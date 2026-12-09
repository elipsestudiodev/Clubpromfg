const { PrismaClient } = require('@prisma/client');
const path = require('path');
const fs = require('fs');

const prisma = new PrismaClient();
const LOGOS_DIR = path.join(process.cwd(), 'uploads', 'logos');

const VALID_STATUSES = new Set(['PENDING', 'APPROVED', 'REJECTED']);

function extractCustomerId(req) {
  const id = Number(req.user?.id || req.user?.customerId);
  return Number.isInteger(id) && id > 0 ? id : null;
}

async function verifyAdmin(req, res) {
  const adminId = Number(req.user?.adminId);
  if (!Number.isInteger(adminId) || adminId <= 0) {
    res.status(403).json({ error: 'Admin access required' });
    return null;
  }
  const admin = await prisma.admins.findUnique({
    where: { id: adminId },
    select: { id: true, fullName: true, isActive: true },
  });
  if (!admin || !admin.isActive) {
    res.status(403).json({ error: 'Admin account not active' });
    return null;
  }
  return admin;
}

function getFileTypeLabel(filename) {
  const ext = path.extname(filename || '').replace('.', '').toUpperCase();
  if (ext === 'JPEG') return 'JPG';
  return ext || 'FILE';
}

function safeRemoveLogoFile(fileName) {
  if (!fileName) return;
  try {
    const target = path.join(LOGOS_DIR, path.basename(fileName));
    if (fs.existsSync(target)) {
      fs.unlinkSync(target);
    }
  } catch (err) {
    console.warn('Could not delete logo file from disk:', fileName, err.message);
  }
}

// ============================================================
// CUSTOMER ENDPOINTS (GreenGrass Account -> Logo Library)
// ============================================================

const getMyLogos = async (req, res) => {
  try {
    const customerId = extractCustomerId(req);
    if (!customerId) {
      return res.status(401).json({ error: 'Customer authentication required' });
    }

    const logos = await prisma.userLogo.findMany({
      where: { customerId },
      orderBy: { createdAt: 'desc' },
    });

    return res.json({ success: true, logos });
  } catch (error) {
    console.error('getMyLogos error:', error);
    return res.status(500).json({ error: 'Failed to load logo library' });
  }
};

const uploadMyLogo = async (req, res) => {
  try {
    const customerId = extractCustomerId(req);
    if (!customerId) {
      if (req.file?.filename) safeRemoveLogoFile(req.file.filename);
      return res.status(401).json({ error: 'Customer authentication required' });
    }

    if (!req.file) {
      return res.status(400).json({ error: 'Please select a logo file to upload' });
    }

    const customer = await prisma.customers.findUnique({
      where: { id: customerId },
      select: { id: true },
    });
    if (!customer) {
      safeRemoveLogoFile(req.file.filename);
      return res.status(404).json({ error: 'Customer account not found' });
    }

    const rawName = String(req.body.name || '').trim();
    const defaultName = path.parse(req.file.originalname).name.slice(0, 120) || 'My Logo';
    const name = (rawName || defaultName).slice(0, 255);

    const created = await prisma.userLogo.create({
      data: {
        customerId,
        name,
        originalFileName: req.file.originalname.slice(0, 255),
        fileName: req.file.filename,
        fileUrl: `/uploads/logos/${req.file.filename}`,
        fileType: getFileTypeLabel(req.file.originalname),
        mimeType: req.file.mimetype || null,
        fileSize: req.file.size || 0,
        status: 'PENDING',
        uploadedBy: 'CUSTOMER',
      },
    });

    return res.status(201).json({
      success: true,
      message: 'Logo uploaded to your library and submitted for review.',
      logo: created,
    });
  } catch (error) {
    if (req.file?.filename) safeRemoveLogoFile(req.file.filename);
    console.error('uploadMyLogo error:', error);
    return res.status(500).json({ error: 'Failed to upload logo' });
  }
};

const updateMyLogo = async (req, res) => {
  try {
    const customerId = extractCustomerId(req);
    if (!customerId) {
      return res.status(401).json({ error: 'Customer authentication required' });
    }

    const logoId = parseInt(req.params.id, 10);
    if (!Number.isInteger(logoId)) {
      return res.status(400).json({ error: 'Invalid logo ID' });
    }

    const existing = await prisma.userLogo.findFirst({
      where: { id: logoId, customerId },
    });
    if (!existing) {
      return res.status(404).json({ error: 'Logo not found' });
    }

    const name = String(req.body.name || '').trim().slice(0, 255);
    if (!name) {
      return res.status(400).json({ error: 'Logo name is required' });
    }

    const updated = await prisma.userLogo.update({
      where: { id: logoId },
      data: { name },
    });

    return res.json({ success: true, logo: updated });
  } catch (error) {
    console.error('updateMyLogo error:', error);
    return res.status(500).json({ error: 'Failed to update logo' });
  }
};

const deleteMyLogo = async (req, res) => {
  try {
    const customerId = extractCustomerId(req);
    if (!customerId) {
      return res.status(401).json({ error: 'Customer authentication required' });
    }

    const logoId = parseInt(req.params.id, 10);
    if (!Number.isInteger(logoId)) {
      return res.status(400).json({ error: 'Invalid logo ID' });
    }

    const existing = await prisma.userLogo.findFirst({
      where: { id: logoId, customerId },
      include: { _count: { select: { orderItemLogos: true } } },
    });
    if (!existing) {
      return res.status(404).json({ error: 'Logo not found' });
    }

    await prisma.userLogo.delete({ where: { id: logoId } });

    // Only delete file on disk if no past orders still reference it
    if ((existing._count?.orderItemLogos || 0) === 0) {
      safeRemoveLogoFile(existing.fileName);
    }

    return res.json({ success: true, message: 'Logo deleted from library' });
  } catch (error) {
    console.error('deleteMyLogo error:', error);
    return res.status(500).json({ error: 'Failed to delete logo' });
  }
};

// ============================================================
// ADMIN ENDPOINTS (Admin Panel -> User Logo Library)
// ============================================================

const adminListLogos = async (req, res) => {
  try {
    const admin = await verifyAdmin(req, res);
    if (!admin) return;

    const search = String(req.query.search || '').trim();
    const statusParam = String(req.query.status || '').trim().toUpperCase();
    const customerIdParam = req.query.customerId ? parseInt(req.query.customerId, 10) : null;

    const where = {};
    if (VALID_STATUSES.has(statusParam)) {
      where.status = statusParam;
    }
    if (Number.isInteger(customerIdParam) && customerIdParam > 0) {
      where.customerId = customerIdParam;
    }
    if (search) {
      where.OR = [
        { name: { contains: search } },
        { originalFileName: { contains: search } },
        { embtrakDesignNumber: { contains: search } },
        { customer: { fullName: { contains: search } } },
        { customer: { email: { contains: search } } },
      ];
    }

    const [logos, totalCount, pendingCount, approvedCount, rejectedCount] = await Promise.all([
      prisma.userLogo.findMany({
        where,
        include: {
          customer: {
            select: {
              id: true,
              fullName: true,
              email: true,
              fishbowlCustomerNumber: true,
            },
          },
          _count: {
            select: { orderItemLogos: true },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.userLogo.count(),
      prisma.userLogo.count({ where: { status: 'PENDING' } }),
      prisma.userLogo.count({ where: { status: 'APPROVED' } }),
      prisma.userLogo.count({ where: { status: 'REJECTED' } }),
    ]);

    return res.json({
      success: true,
      logos,
      summary: {
        total: totalCount,
        pending: pendingCount,
        approved: approvedCount,
        rejected: rejectedCount,
      },
    });
  } catch (error) {
    console.error('adminListLogos error:', error);
    return res.status(500).json({ error: 'Failed to fetch user logos' });
  }
};

const adminUploadLogo = async (req, res) => {
  try {
    const admin = await verifyAdmin(req, res);
    if (!admin) {
      if (req.file?.filename) safeRemoveLogoFile(req.file.filename);
      return;
    }

    if (!req.file) {
      return res.status(400).json({ error: 'Please select a logo file to upload' });
    }

    const customerId = parseInt(req.body.customerId, 10);
    if (!Number.isInteger(customerId) || customerId <= 0) {
      safeRemoveLogoFile(req.file.filename);
      return res.status(400).json({ error: 'Valid customerId is required' });
    }

    const customer = await prisma.customers.findUnique({
      where: { id: customerId },
      select: { id: true, fullName: true, email: true },
    });
    if (!customer) {
      safeRemoveLogoFile(req.file.filename);
      return res.status(404).json({ error: 'Customer not found' });
    }

    const rawName = String(req.body.name || '').trim();
    const defaultName = path.parse(req.file.originalname).name.slice(0, 120) || 'Customer Logo';
    const name = (rawName || defaultName).slice(0, 255);
    const statusRaw = String(req.body.status || 'APPROVED').toUpperCase();
    const status = VALID_STATUSES.has(statusRaw) ? statusRaw : 'APPROVED';
    const adminNotes = req.body.adminNotes ? String(req.body.adminNotes).trim() : null;
    const embtrakDesignNumber = req.body.embtrakDesignNumber
      ? String(req.body.embtrakDesignNumber).trim().slice(0, 100)
      : null;

    const created = await prisma.userLogo.create({
      data: {
        customerId,
        name,
        originalFileName: req.file.originalname.slice(0, 255),
        fileName: req.file.filename,
        fileUrl: `/uploads/logos/${req.file.filename}`,
        fileType: getFileTypeLabel(req.file.originalname),
        mimeType: req.file.mimetype || null,
        fileSize: req.file.size || 0,
        status,
        uploadedBy: 'ADMIN',
        adminNotes,
        embtrakDesignNumber,
      },
      include: {
        customer: {
          select: {
            id: true,
            fullName: true,
            email: true,
            fishbowlCustomerNumber: true,
          },
        },
      },
    });

    return res.status(201).json({
      success: true,
      message: `Logo uploaded for ${customer.fullName}`,
      logo: created,
    });
  } catch (error) {
    if (req.file?.filename) safeRemoveLogoFile(req.file.filename);
    console.error('adminUploadLogo error:', error);
    return res.status(500).json({ error: 'Failed to upload customer logo' });
  }
};

const adminUpdateLogo = async (req, res) => {
  try {
    const admin = await verifyAdmin(req, res);
    if (!admin) return;

    const logoId = parseInt(req.params.id, 10);
    if (!Number.isInteger(logoId)) {
      return res.status(400).json({ error: 'Invalid logo ID' });
    }

    const existing = await prisma.userLogo.findUnique({ where: { id: logoId } });
    if (!existing) {
      return res.status(404).json({ error: 'Logo not found' });
    }

    const data = {};
    if (req.body.name !== undefined) {
      const cleanName = String(req.body.name).trim().slice(0, 255);
      if (!cleanName) return res.status(400).json({ error: 'Logo name cannot be empty' });
      data.name = cleanName;
    }
    if (req.body.status !== undefined) {
      const nextStatus = String(req.body.status).toUpperCase();
      if (!VALID_STATUSES.has(nextStatus)) {
        return res.status(400).json({ error: 'Status must be PENDING, APPROVED, or REJECTED' });
      }
      data.status = nextStatus;
    }
    if (req.body.adminNotes !== undefined) {
      data.adminNotes = String(req.body.adminNotes || '').trim() || null;
    }
    if (req.body.embtrakDesignNumber !== undefined) {
      data.embtrakDesignNumber = String(req.body.embtrakDesignNumber || '').trim().slice(0, 100) || null;
    }

    const updated = await prisma.userLogo.update({
      where: { id: logoId },
      data,
      include: {
        customer: {
          select: {
            id: true,
            fullName: true,
            email: true,
            fishbowlCustomerNumber: true,
          },
        },
        _count: {
          select: { orderItemLogos: true },
        },
      },
    });

    return res.json({ success: true, logo: updated });
  } catch (error) {
    console.error('adminUpdateLogo error:', error);
    return res.status(500).json({ error: 'Failed to update logo' });
  }
};

const adminDeleteLogo = async (req, res) => {
  try {
    const admin = await verifyAdmin(req, res);
    if (!admin) return;

    const logoId = parseInt(req.params.id, 10);
    if (!Number.isInteger(logoId)) {
      return res.status(400).json({ error: 'Invalid logo ID' });
    }

    const existing = await prisma.userLogo.findUnique({
      where: { id: logoId },
      include: { _count: { select: { orderItemLogos: true } } },
    });
    if (!existing) {
      return res.status(404).json({ error: 'Logo not found' });
    }

    await prisma.userLogo.delete({ where: { id: logoId } });

    if ((existing._count?.orderItemLogos || 0) === 0) {
      safeRemoveLogoFile(existing.fileName);
    }

    return res.json({ success: true, message: 'Logo deleted' });
  } catch (error) {
    console.error('adminDeleteLogo error:', error);
    return res.status(500).json({ error: 'Failed to delete logo' });
  }
};

const downloadLogoFile = async (req, res) => {
  try {
    const logoId = parseInt(req.params.id, 10);
    if (!Number.isInteger(logoId)) {
      return res.status(400).json({ error: 'Invalid logo ID' });
    }

    const logo = await prisma.userLogo.findUnique({ where: { id: logoId } });
    if (!logo) {
      return res.status(404).json({ error: 'Logo not found' });
    }

    const filePath = path.join(LOGOS_DIR, path.basename(logo.fileName));
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ error: 'Logo file missing on server' });
    }

    return res.download(filePath, logo.originalFileName || logo.fileName);
  } catch (error) {
    console.error('downloadLogoFile error:', error);
    return res.status(500).json({ error: 'Failed to download logo' });
  }
};

module.exports = {
  getMyLogos,
  uploadMyLogo,
  updateMyLogo,
  deleteMyLogo,
  adminListLogos,
  adminUploadLogo,
  adminUpdateLogo,
  adminDeleteLogo,
  downloadLogoFile,
};

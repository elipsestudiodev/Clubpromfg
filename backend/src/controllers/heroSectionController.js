const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
const path = require('path');
const fs = require('fs');

const getHeroSections = async (req, res) => {
    const { page = 1, limit = 10, search = '', sort = 'createdAt', order = 'asc', website } = req.query;
    const pageNum = parseInt(page) || 1;
    const limitNum = parseInt(limit) || 10;

    const skip = (pageNum - 1) * limitNum;
    try {
        const where = {};
        if (website && website !== 'all') {
            where.website = website;
        }
        if (search) {
            where.OR = [
                { title: { contains: search } },
            ];
        }

        const [heroSections, total] = await prisma.$transaction([
            prisma.heroSection.findMany({
                where,
                orderBy: { [sort]: order === 'desc' ? 'desc' : 'asc' },
                skip,
                take: limitNum,
            }),
            prisma.heroSection.count({ where }),
        ]);
        res.status(200).json({
            data: heroSections,
            pagination: {
                total,
                page: pageNum,
                limit: limitNum,
                totalPages: Math.max(1, Math.ceil(total / limitNum)),
            },
        });
    } catch (error) {
        console.error('Get hero sections error:', error);
        res.status(500).json({ error: 'Failed to fetch hero sections' });
    }
};

const getHeroSectionById = async (req, res) => {
    try {
        const { id } = req.params;
        const heroSection = await prisma.heroSection.findUnique({
            where: { id: parseInt(id) },
        });
        if (!heroSection) {
            return res.status(404).json({ error: 'Hero section not found' });
        }
        res.status(200).json({ data: heroSection });
    } catch (error) {
        console.error('Get hero section by ID error:', error);
        res.status(500).json({ error: 'Failed to fetch hero section' });
    }
};

const createHeroSection = async (req, res) => {
    try {
        const { title, description, ctaTextOne, ctaLinkOne, ctaTextTwo, ctaLinkTwo, imgAlt, website = 'greengrass', isActive } = req.body;
        let imageUrl = null;
        if (req.file) {
            imageUrl = `/uploads/hero/${req.file.filename}`;
        }
        const newHeroSection = await prisma.heroSection.create({
            data: {
                title,
                description,
                ctaTextOne,
                ctaLinkOne,
                ctaTextTwo,
                ctaLinkTwo,
                imageUrl,
                imgAlt,
                website: website || 'greengrass',
                isActive: isActive !== undefined ? (isActive === 'true' || isActive === true) : true,
            },
        });
        res.status(201).json({ heroSection: newHeroSection, message: 'Hero section created successfully' });
    }
    catch (error) {
        console.error('Create hero section error:', error);
        res.status(500).json({ error: 'Failed to create hero section' });
    }
};

const updateHeroSection = async (req, res) => {

    try {
        const { id } = req.params;
        const { title, description, ctaTextOne, ctaLinkOne, ctaTextTwo, ctaLinkTwo, imgAlt, website, isActive } = req.body;

        const existingHero = await prisma.heroSection.findUnique({
            where: { id: parseInt(id) }
        });

        if (!existingHero) {
            return res.status(404).json({ error: 'Hero section not found' });
        }

        let imageUrl = existingHero.imageUrl;
        if (req.file) {
            // Delete old image
            if (existingHero.imageUrl) {
                const oldPath = path.join(process.cwd(), existingHero.imageUrl);
                if (fs.existsSync(oldPath)) {
                    fs.unlinkSync(oldPath);
                }
            }
            imageUrl = `/uploads/hero/${req.file.filename}`;
        }

        const updateData = { title, description, ctaTextOne, ctaLinkOne, ctaTextTwo, ctaLinkTwo, imageUrl, imgAlt };
        if (website) updateData.website = website;
        if (isActive !== undefined) updateData.isActive = (isActive === 'true' || isActive === true);

        const updatedHeroSection = await prisma.heroSection.update({
            where: { id: parseInt(id) },
            data: updateData,
        });
        res.status(200).json({ heroSection: updatedHeroSection, message: 'Hero section updated successfully' });
    }
    catch (error) {
        console.error('Update hero section error:', error);
        res.status(500).json({ error: 'Failed to update hero section' });
    }
};

const deleteHeroSection = async (req, res) => {
    try {
        const { id } = req.params;
        const deletedHeroSection = await prisma.heroSection.update({
            where: { id: parseInt(id) },
            data: { isActive: false },
        });
        res.status(200).json({ message: 'Hero section deleted successfully', data: deletedHeroSection });
    }
    catch (error) {
        console.error('Delete hero section error:', error);
        res.status(500).json({ error: 'Failed to delete hero section' });
    }
};

const bulkDeleteHeroSections = async (req, res) => {
    try {
        const { ids } = req.body; // Expecting an array of IDs to delete
        await prisma.heroSection.deleteMany({
            where: { id: { in: ids.map(id => parseInt(id)) } },
        });
        res.status(200).json({ message: 'Hero sections deleted successfully' });
    }
    catch (error) {
        console.error('Bulk delete hero sections error:', error);
        res.status(500).json({ error: 'Failed to delete hero sections' });
    }
};

const listHeroSections = async (req, res) => {
    try {
        const { website } = req.query;
        const where = { isActive: true };
        if (website && website !== 'all') {
            where.website = website;
        }
        const heroSections = await prisma.heroSection.findMany({
            where,
            orderBy: { createdAt: 'asc' },
        });
        res.status(200).json({ data: heroSections });
    } catch (error) {
        console.error('List hero sections error:', error);
        res.status(500).json({ error: 'Failed to fetch hero sections' });
    }
};

module.exports = {
    getHeroSections,
    getHeroSectionById,
    createHeroSection,
    updateHeroSection,
    deleteHeroSection,
    bulkDeleteHeroSections,
    listHeroSections,
};
const express = require('express');
const router = express.Router();
const { authenticateToken } = require('../middlewares/authMiddleware');
const { upload } = require('../middlewares/multer');
const {
  getMyLogos,
  uploadMyLogo,
  updateMyLogo,
  deleteMyLogo,
  adminListLogos,
  adminUploadLogo,
  adminUpdateLogo,
  adminDeleteLogo,
  downloadLogoFile,
} = require('../controllers/logoController');

// Clean JSON error handler wrapper for Multer logo uploads
function handleLogoUpload(req, res, next) {
  upload.userLogo(req, res, (err) => {
    if (err) {
      const msg =
        err.code === 'LIMIT_FILE_SIZE'
          ? 'File size exceeds 25 MB limit.'
          : err.message || 'File upload failed';
      return res.status(400).json({ error: msg });
    }
    next();
  });
}

// Customer routes (GreenGrass Account -> Logo Library)
router.get('/logos/my', authenticateToken, getMyLogos);
router.post('/logos/my', authenticateToken, handleLogoUpload, uploadMyLogo);
router.patch('/logos/my/:id', authenticateToken, updateMyLogo);
router.delete('/logos/my/:id', authenticateToken, deleteMyLogo);

// File download (uses original filename with Content-Disposition: attachment)
router.get('/logos/:id/download', downloadLogoFile);

// Admin routes (Admin Panel -> User Logo Library)
router.get('/admin/logos', authenticateToken, adminListLogos);
router.post('/admin/logos', authenticateToken, handleLogoUpload, adminUploadLogo);
router.patch('/admin/logos/:id', authenticateToken, adminUpdateLogo);
router.delete('/admin/logos/:id', authenticateToken, adminDeleteLogo);

module.exports = router;

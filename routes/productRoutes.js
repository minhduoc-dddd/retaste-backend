const express = require('express');
const router = express.Router();
const {
  getAllProducts,
  createProduct,
  updateProduct,
  toggleProductAvailability,
  getRecommendations,
  deleteProduct
} = require('../controllers/productController');
const { requireAdmin, requireStaffOrAdmin } = require('../middleware/authMiddleware');

router.get('/', getAllProducts);
router.get('/recommend/:userId', getRecommendations);
router.post('/', requireAdmin, createProduct);
router.put('/:id', requireStaffOrAdmin, updateProduct);
router.patch('/:id/availability', requireStaffOrAdmin, toggleProductAvailability);
router.delete('/:id', requireAdmin, deleteProduct);

module.exports = router;

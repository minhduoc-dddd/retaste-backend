const express = require('express');
const router = express.Router();
const {
  registerUser,
  loginUser,
  demoLoginUser,
  forgotPassword,
  resetPassword,
  getAllUsers,
  updateUserRole
} = require('../controllers/userController');

router.post('/register', registerUser);
router.post('/login', loginUser);
router.post('/demo-login', demoLoginUser);
router.post('/forgot-password', forgotPassword);
router.post('/reset-password', resetPassword);
router.get('/', getAllUsers);
router.put('/:id/role', updateUserRole);

module.exports = router;

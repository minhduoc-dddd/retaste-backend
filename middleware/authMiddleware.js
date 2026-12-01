const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'doan_cdio_se447_nhom9_secret_key';

const isAdminRole = (role) => ['admin', 'Admin', 'quan_tri'].includes(role);
const isStaffRole = (role) => ['nhan_vien', 'staff', 'Staff', 'Nhân viên', 'employee'].includes(role);

// Giải mã thông tin quyền hạn từ JWT Token (hoặc header dự phòng cho phiên Demo nội bộ)
const extractUserAuth = (req) => {
  const authHeader = req.headers.authorization || '';
  if (authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token && token !== 'null' && token !== 'undefined') {
      try {
        const decoded = jwt.verify(token, JWT_SECRET);
        return { id: decoded.id, role: decoded.role };
      } catch {
        return null;
      }
    }
  }

  const fallbackRole = req.headers['x-user-role'];
  if (fallbackRole) {
    return { id: req.headers['x-user-id'] || null, role: fallbackRole };
  }
  return null;
};

// Chỉ cho phép Admin (Chủ quán)
const requireAdmin = (req, res, next) => {
  const auth = extractUserAuth(req);
  if (!auth || !isAdminRole(auth.role)) {
    return res.status(403).json({
      message: 'Từ chối truy cập! Chỉ Quản trị viên (Admin) mới có quyền thêm, sửa hoặc xóa món ăn.'
    });
  }
  req.userAuth = auth;
  next();
};

// Cho phép cả Admin và Nhân viên (dùng cho thao tác bật/tắt hết món tạm thời)
const requireStaffOrAdmin = (req, res, next) => {
  const auth = extractUserAuth(req);
  if (!auth || (!isAdminRole(auth.role) && !isStaffRole(auth.role))) {
    return res.status(403).json({
      message: 'Từ chối truy cập! Cần quyền Quản trị viên hoặc Nhân viên.'
    });
  }
  req.userAuth = auth;
  next();
};

module.exports = {
  isAdminRole,
  isStaffRole,
  extractUserAuth,
  requireAdmin,
  requireStaffOrAdmin
};


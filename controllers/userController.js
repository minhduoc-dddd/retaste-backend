const User = require('../models/User');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'doan_cdio_se447_nhom9_secret_key';

const signUserToken = (user) =>
  jwt.sign({ id: user._id, role: user.role }, JWT_SECRET, { expiresIn: '7d' });

const formatUserResponse = (user) => ({
  id: user._id,
  name: user.full_name,
  full_name: user.full_name,
  email: user.email,
  role: user.role,
  phone_number: user.phone_number || '',
  token: signUserToken(user)
});

// 1. Đăng ký tài khoản
const registerUser = async (req, res) => {
  try {
    const { full_name, email, password, phone_number } = req.body;

    if (!full_name || !email || !password) {
      return res.status(400).json({ message: 'Vui lòng nhập đầy đủ họ tên, email và mật khẩu!' });
    }

    if (String(password).length < 6) {
      return res.status(400).json({ message: 'Mật khẩu phải có ít nhất 6 ký tự!' });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const userExists = await User.findOne({ email: normalizedEmail });
    if (userExists) {
      return res.status(400).json({ message: 'Email đã được sử dụng!' });
    }

    const salt = await bcrypt.genSalt(10);
    const password_hash = await bcrypt.hash(password, salt);

    const role = normalizedEmail === 'dominhduoc283@gmail.com' ? 'admin' : 'khach_hang';

    const newUser = new User({
      full_name: full_name.trim(),
      email: normalizedEmail,
      password_hash,
      role,
      phone_number: phone_number || ''
    });

    const savedUser = await newUser.save();
    res.status(201).json({
      message: 'Đăng ký thành công!',
      user: {
        id: savedUser._id,
        name: savedUser.full_name,
        email: savedUser.email,
        role: savedUser.role,
        phone_number: savedUser.phone_number
      }
    });
  } catch (error) {
    res.status(500).json({ message: 'Lỗi khi đăng ký', error: error.message });
  }
};

// 2. Đăng nhập
const loginUser = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: 'Vui lòng nhập email và mật khẩu!' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = await User.findOne({
      $or: [{ email: normalizedEmail }, { email: email.trim() }]
    });

    if (!user) {
      return res.status(400).json({ message: 'Email không tồn tại trong hệ thống!' });
    }

    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      return res.status(400).json({ message: 'Mật khẩu không chính xác!' });
    }

    res.json({
      message: 'Đăng nhập thành công',
      user: formatUserResponse(user)
    });
  } catch (error) {
    res.status(500).json({ message: 'Lỗi khi đăng nhập', error: error.message });
  }
};

// 2b. Đăng nhập nhanh phục vụ Demo (cấp JWT thật từ MongoDB)
const demoLoginUser = async (req, res) => {
  try {
    const { roleType } = req.body;
    const profiles = {
      admin: {
        full_name: 'Minh Dược',
        email: 'dominhduoc283@gmail.com',
        role: 'admin',
        phone_number: '0905888999'
      },
      staff: {
        full_name: 'Phi Long (Nhân viên)',
        email: 'philong.staff@retaste.vn',
        role: 'nhan_vien',
        phone_number: '0905666777'
      },
      customer: {
        full_name: 'Khách hàng RETASTE',
        email: 'khachhang@retaste.vn',
        role: 'khach_hang',
        phone_number: '0905123456'
      }
    };

    const target = profiles[roleType] || profiles.customer;
    let user = await User.findOne({ email: target.email });

    if (!user) {
      const salt = await bcrypt.genSalt(10);
      const password_hash = await bcrypt.hash('123456', salt);
      user = await User.create({
        ...target,
        password_hash
      });
    } else if (user.role !== target.role) {
      user.role = target.role;
      await user.save();
    }

    res.json({
      message: `Đăng nhập nhanh quyền ${target.role === 'admin' ? 'Quản trị viên' : target.role === 'nhan_vien' ? 'Nhân viên' : 'Khách hàng'} thành công!`,
      user: formatUserResponse(user)
    });
  } catch (error) {
    res.status(500).json({ message: 'Lỗi đăng nhập Demo', error: error.message });
  }
};

// 3. Yêu cầu Quên mật khẩu - Sinh mã OTP 6 chữ số (Gửi Email thật nếu có SMTP + Hỗ trợ Demo OTP)
const forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;
    if (!email || !email.trim()) {
      return res.status(400).json({ message: 'Vui lòng nhập địa chỉ Email đã đăng ký!' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = await User.findOne({
      $or: [{ email: normalizedEmail }, { email: email.trim() }]
    });

    if (!user) {
      return res.status(404).json({ message: 'Không tìm thấy tài khoản nào với địa chỉ Email này!' });
    }

    // Sinh mã OTP 6 chữ số ngẫu nhiên, hiệu lực 5 phút
    const otp = String(Math.floor(100000 + Math.random() * 900000));
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

    user.reset_otp = otp;
    user.reset_otp_expires = expiresAt;
    await user.save();

    // Thử gửi qua Gmail SMTP nếu môi trường đã cấu hình EMAIL_USER & EMAIL_PASS + cài nodemailer
    let emailSent = false;
    const smtpUser = process.env.EMAIL_USER || process.env.SMTP_USER;
    const smtpPass = process.env.EMAIL_PASS || process.env.SMTP_PASS;

    if (smtpUser && smtpPass) {
      try {
        // eslint-disable-next-line global-require
        const nodemailer = require('nodemailer');
        const transporter = nodemailer.createTransport({
          service: 'gmail',
          auth: { user: smtpUser, pass: smtpPass }
        });

        await transporter.sendMail({
          from: `"RETASTE Restaurant" <${smtpUser}>`,
          to: user.email,
          subject: '[RETASTE] Mã xác thực OTP khôi phục mật khẩu',
          html: `
            <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 16px;">
              <h2 style="color: #1E40AF; margin-top: 0;">Khôi phục mật khẩu RETASTE</h2>
              <p>Xin chào <strong>${user.full_name}</strong>,</p>
              <p>Mã xác thực OTP để đặt lại mật khẩu của bạn là:</p>
              <div style="background: #eff6ff; border: 2px dashed #3b82f6; border-radius: 12px; padding: 16px; text-align: center; font-size: 28px; font-weight: bold; letter-spacing: 6px; color: #1d4ed8;">
                ${otp}
              </div>
              <p style="font-size: 13px; color: #64748b; margin-top: 16px;">Mã này có hiệu lực trong vòng <strong>5 phút</strong>. Tuyệt đối không chia sẻ mã cho người khác.</p>
            </div>
          `
        });
        emailSent = true;
      } catch (mailErr) {
        console.warn('⚠️ Không gửi được SMTP Email, chuyển sang chế độ Demo OTP:', mailErr.message);
      }
    }

    console.log(`🔐 [OTP KHÔI PHỤC MẬT KHẨU] Email: ${user.email} | OTP: ${otp} (Hết hạn sau 5 phút)`);

    return res.json({
      message: emailSent
        ? `Mã OTP 6 số đã được gửi tới hộp thư ${user.email}!`
        : `Đã tạo mã OTP khôi phục mật khẩu cho ${user.email}!`,
      emailSent,
      demoOtp: emailSent ? undefined : otp,
      expiresInSeconds: 300
    });
  } catch (error) {
    res.status(500).json({ message: 'Lỗi xử lý yêu cầu quên mật khẩu', error: error.message });
  }
};

// 4. Xác nhận mã OTP & Đặt lại mật khẩu mới
const resetPassword = async (req, res) => {
  try {
    const { email, otp, newPassword } = req.body;

    if (!email || !otp || !newPassword) {
      return res.status(400).json({ message: 'Vui lòng nhập đầy đủ Email, mã OTP và mật khẩu mới!' });
    }

    if (String(newPassword).length < 6) {
      return res.status(400).json({ message: 'Mật khẩu mới phải có ít nhất 6 ký tự!' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = await User.findOne({
      $or: [{ email: normalizedEmail }, { email: email.trim() }]
    });

    if (!user) {
      return res.status(404).json({ message: 'Tài khoản không tồn tại!' });
    }

    if (!user.reset_otp || !user.reset_otp_expires) {
      return res.status(400).json({ message: 'Bạn chưa yêu cầu mã khôi phục hoặc mã đã được sử dụng!' });
    }

    if (new Date() > new Date(user.reset_otp_expires)) {
      user.reset_otp = null;
      user.reset_otp_expires = null;
      await user.save();
      return res.status(400).json({ message: 'Mã OTP đã hết hạn (quá 5 phút). Vui lòng lấy lại mã mới!' });
    }

    if (String(user.reset_otp).trim() !== String(otp).trim()) {
      return res.status(400).json({ message: 'Mã xác thực OTP không chính xác!' });
    }

    const salt = await bcrypt.genSalt(10);
    user.password_hash = await bcrypt.hash(String(newPassword), salt);
    user.reset_otp = null;
    user.reset_otp_expires = null;
    await user.save();

    return res.json({
      message: 'Đặt lại mật khẩu mới thành công! Bây giờ bạn có thể đăng nhập bằng mật khẩu mới.'
    });
  } catch (error) {
    res.status(500).json({ message: 'Lỗi khi đặt lại mật khẩu', error: error.message });
  }
};

// 5. Lấy danh sách toàn bộ người dùng / nhân viên (Admin)
const getAllUsers = async (req, res) => {
  try {
    const users = await User.find().select('-password_hash -reset_otp -reset_otp_expires').sort({ createdAt: -1 });
    res.json(users);
  } catch (error) {
    res.status(500).json({ message: 'Lỗi lấy danh sách người dùng', error: error.message });
  }
};

// 6. Cập nhật phân quyền / Trao quyền cho nhân viên (Admin)
const updateUserRole = async (req, res) => {
  try {
    const { role } = req.body;
    const validRoles = ['khach_hang', 'nhan_vien', 'admin'];
    if (!validRoles.includes(role)) {
      return res.status(400).json({ message: 'Quyền không hợp lệ' });
    }

    const updatedUser = await User.findByIdAndUpdate(
      req.params.id,
      { role },
      { new: true }
    ).select('-password_hash -reset_otp -reset_otp_expires');

    if (!updatedUser) {
      return res.status(404).json({ message: 'Không tìm thấy người dùng' });
    }
    res.json(updatedUser);
  } catch (error) {
    res.status(500).json({ message: 'Lỗi khi cập nhật quyền', error: error.message });
  }
};

module.exports = {
  registerUser,
  loginUser,
  demoLoginUser,
  forgotPassword,
  resetPassword,
  getAllUsers,
  updateUserRole
};

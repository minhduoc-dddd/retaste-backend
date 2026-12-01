const mongoose = require('mongoose');

const settingSchema = new mongoose.Schema({
  enable_cod: { type: Boolean, default: true },
  enable_momo: { type: Boolean, default: true },
  enable_bank: { type: Boolean, default: true },
  gemini_api_key: { type: String, default: '' },
  bank_info: {
    bank_id: { type: String, default: 'MB' }, // Ngân hàng thụ hưởng (Mã Napas/VietQR: MB, VCB, ICB...)
    bank_name: { type: String, default: 'MB Bank - Ngân hàng Quân Đội' },
    account_no: { type: String, default: '0388889999' }, // Số tài khoản nhận thanh toán
    account_name: { type: String, default: 'RETASTE RESTAURANT' } // Tên chủ tài khoản thụ hưởng
  }
}, { timestamps: true });

module.exports = mongoose.model('Setting', settingSchema);

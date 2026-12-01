const express = require('express');
const router = express.Router();
const Attendance = require('../models/Attendance');
const { requireAdmin } = require('../middleware/authMiddleware');

// 1. Nhân viên / Admin Check-in đầu ca
router.post('/checkin', async (req, res) => {
  try {
    const { employee_id, employee_name, date, check_in_time, status, note } = req.body;

    if (!employee_id || !employee_name || !date) {
      return res.status(400).json({ message: 'Thiếu thông tin nhân viên hoặc ngày chấm công!' });
    }

    // Kiểm tra xem nhân viên này hôm nay đã check-in chưa
    const existing = await Attendance.findOne({ employee_id, date });
    if (existing) {
      return res.status(400).json({ message: 'Hôm nay bạn đã check-in rồi!' });
    }

    const newRecord = new Attendance({
      employee_id,
      employee_name,
      date,
      check_in_time: check_in_time || '',
      status: status || 'Đúng giờ',
      note: note || ''
    });
    await newRecord.save();
    res.status(201).json(newRecord);
  } catch (error) {
    res.status(500).json({ error: 'Lỗi khi check-in', details: error.message });
  }
});

// 2. Nhân viên Check-out cuối ca
router.put('/checkout/:id', async (req, res) => {
  try {
    const { check_out_time } = req.body;
    const record = await Attendance.findByIdAndUpdate(
      req.params.id,
      { check_out_time },
      { new: true }
    );
    if (!record) {
      return res.status(404).json({ message: 'Không tìm thấy bản ghi chấm công!' });
    }
    res.json(record);
  } catch (error) {
    res.status(500).json({ error: 'Lỗi khi check-out' });
  }
});

// 3. Lấy danh sách chấm công (Nhân viên chỉ lấy của mình, Admin lấy tất cả)
router.get('/', async (req, res) => {
  try {
    const { employee_id } = req.query;
    const query = employee_id ? { employee_id } : {};

    const records = await Attendance.find(query).sort({ date: -1, createdAt: -1 });
    res.json(records);
  } catch (error) {
    res.status(500).json({ error: 'Lỗi lấy dữ liệu chấm công' });
  }
});

// 4. Admin thêm bản ghi chấm công thủ công / chấm công bù (Chỉ Admin)
router.post('/admin-create', requireAdmin, async (req, res) => {
  try {
    const { employee_id, employee_name, date, check_in_time, check_out_time, status, note } = req.body;

    if (!employee_name || !String(employee_name).trim() || !date) {
      return res.status(400).json({ message: 'Vui lòng nhập Tên nhân viên và Ngày làm việc!' });
    }

    const cleanName = String(employee_name).trim();
    const record = new Attendance({
      employee_id: employee_id || `manual_${cleanName.toLowerCase().replace(/\s+/g, '_')}`,
      employee_name: cleanName,
      date,
      check_in_time: check_in_time || '',
      check_out_time: check_out_time || '',
      status: status || 'Đúng giờ',
      note: note || ''
    });

    const saved = await record.save();
    res.status(201).json(saved);
  } catch (error) {
    res.status(500).json({ message: 'Lỗi khi thêm bản ghi chấm công', error: error.message });
  }
});

// 5. Admin chỉnh sửa thủ công thông tin chấm công (Chỉ Admin)
router.put('/admin-edit/:id', requireAdmin, async (req, res) => {
  try {
    const { employee_name, date, check_in_time, check_out_time, status, note } = req.body;
    const updateFields = {};
    if (employee_name !== undefined && String(employee_name).trim()) {
      updateFields.employee_name = String(employee_name).trim();
    }
    if (date !== undefined && date) updateFields.date = date;
    if (check_in_time !== undefined) updateFields.check_in_time = check_in_time;
    if (check_out_time !== undefined) updateFields.check_out_time = check_out_time;
    if (status !== undefined) updateFields.status = status;
    if (note !== undefined) updateFields.note = note;

    const record = await Attendance.findByIdAndUpdate(
      req.params.id,
      updateFields,
      { new: true }
    );
    if (!record) {
      return res.status(404).json({ message: 'Không tìm thấy bản ghi chấm công!' });
    }
    res.json(record);
  } catch (error) {
    res.status(500).json({ message: 'Lỗi khi cập nhật chấm công', error: error.message });
  }
});

// 6. Admin xóa bản ghi chấm công (Chỉ Admin)
router.delete('/:id', requireAdmin, async (req, res) => {
  try {
    const deleted = await Attendance.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ message: 'Không tìm thấy bản ghi chấm công để xóa!' });
    }
    res.json({ message: 'Đã xóa bản ghi chấm công thành công!' });
  } catch (error) {
    res.status(500).json({ message: 'Lỗi khi xóa bản ghi chấm công', error: error.message });
  }
});

module.exports = router;

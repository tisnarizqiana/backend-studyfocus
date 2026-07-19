import jwt from 'jsonwebtoken';

export const requireAuth = (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1];
  
  if (!token) {
    return res.status(401).json({ error: 'Akses ditolak: Token tidak ditemukan' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'supersecretjwtkey_please_change_in_production');
    req.user = decoded; // { userId, role, institutionId }
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Akses ditolak: Token tidak valid' });
  }
};

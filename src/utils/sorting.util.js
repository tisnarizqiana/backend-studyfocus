/**
 * Menghitung skor prioritas. Semakin besar skor, semakin tinggi prioritasnya.
 * Skor = (Bobot Kesulitan) + (Bobot Urgency)
 */
export const calculatePriorityScore = (deadlineDate, difficulty) => {
  if (!deadlineDate) return difficulty * 0.4; // Fallback jika tidak ada deadline
  
  const now = new Date();
  const deadline = new Date(deadlineDate);
  const hoursRemaining = (deadline - now) / (1000 * 60 * 60);
  
  // Normalisasi urgency: jika waktu sisa sangat sedikit (< 24 jam), urgency tinggi.
  let urgencyScore = 0;
  if (hoursRemaining <= 0) urgencyScore = 6; // Overdue
  else if (hoursRemaining <= 24) urgencyScore = 5;
  else if (hoursRemaining <= 72) urgencyScore = 4;
  else if (hoursRemaining <= 168) urgencyScore = 3; // 1 minggu
  else urgencyScore = 1;

  // Formula: 60% Bobot untuk Urgency, 40% untuk Difficulty
  return (urgencyScore * 0.6) + ((difficulty || 1) * 0.4);
};

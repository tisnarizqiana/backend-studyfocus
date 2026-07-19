import { GoogleGenerativeAI, SchemaType } from '@google/generative-ai';
import dotenv from 'dotenv';

dotenv.config();

// Inisialisasi koneksi Google Generative AI menggunakan environment variables
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '');

/**
 * Fungsi untuk memecah tugas utama menjadi beberapa subtask menggunakan Gemini AI.
 * 
 * @param {string} taskTitle - Judul tugas utama
 * @param {string} description - Deskripsi tugas utama
 * @param {string} deadline - Tenggat waktu tugas
 * @returns {Promise<Array<{title: string, estimated_minutes: number, difficulty: number}>>}
 */
export const breakDownTaskWithAI = async (taskTitle, description, deadline) => {
  try {
    // System Instruction yang sangat ketat untuk memastikan Gemini HANYA merespons JSON murni
    const systemInstruction = `
      Anda adalah seorang asisten produktivitas tingkat Senior. 
      Tugas Anda adalah memecah tugas kompleks menjadi langkah-langkah kecil (subtasks) yang dapat ditindaklanjuti.
      Berikan respons murni dalam format JSON array berstruktur persis seperti ini:
      [{ "title": string, "estimated_minutes": number, "difficulty": number }]
      Jangan berikan teks tambahan atau format markdown (seperti \`\`\`json).
    `;

    const prompt = `
      Pecah tugas berikut:
      Tugas: ${taskTitle}
      Deskripsi: ${description || 'Tidak ada deskripsi'}
      Deadline: ${deadline || 'Tidak ada deadline'}
    `;

    // Skema tipe kembalian (Response Schema) untuk memaksa output sesuai kebutuhan
    const responseSchema = {
      type: SchemaType.ARRAY,
      description: "Daftar subtask yang dihasilkan oleh AI",
      items: {
        type: SchemaType.OBJECT,
        properties: {
          title: { type: SchemaType.STRING, description: "Judul subtask" },
          estimated_minutes: { type: SchemaType.INTEGER, description: "Estimasi waktu pengerjaan (dalam menit)" },
          difficulty: { type: SchemaType.INTEGER, description: "Tingkat kesulitan (1-5)" }
        },
        required: ["title", "estimated_minutes", "difficulty"]
      }
    };

    const model = genAI.getGenerativeModel({ 
      model: 'gemini-flash-latest',
      systemInstruction: systemInstruction,
      generationConfig: { 
        responseMimeType: "application/json", 
        responseSchema: responseSchema 
      }
    });

    const result = await model.generateContent(prompt);
    const rawText = result.response.text();
    
    // Parsing JSON dengan error handling yang solid
    try {
      const subtasks = JSON.parse(rawText);
      
      // Validasi sederhana jika kembalian bukan array
      if (!Array.isArray(subtasks)) {
         throw new Error("Respons AI tidak berformat array JSON.");
      }
      
      return subtasks;
    } catch (parseError) {
      console.error("Gagal melakukan parsing JSON dari Gemini:", rawText);
      throw new Error("Format AI tidak valid.");
    }
  } catch (error) {
    console.error("Error pada breakDownTaskWithAI:", error);
    throw new Error("Terjadi kesalahan sistem saat menghubungi Gemini AI.");
  }
};

/**
 * Chat interaktif dengan AI Tutor
 */
export const chatWithAITutor = async (history = [], newMessage = "", tasksContext = []) => {
  try {
    let systemInstruction = "Mulai sekarang Anda adalah 'StudyFocus Tutor', asisten belajar yang ramah, memotivasi, dan suportif. Jelaskan setiap pertanyaan dengan bahasa yang ringkas, mudah dimengerti, serta berikan contoh relevan. Gunakan format Markdown.";
    
    if (tasksContext && tasksContext.length > 0) {
      systemInstruction += `\n\nSebagai informasi konteks, berikut adalah daftar tugas dan progres pengguna saat ini (dalam format JSON):\n${JSON.stringify(tasksContext)}\n\nGunakan data ini secara cerdas JIKA pengguna bertanya tentang tugas mereka, apa yang belum selesai, atau meminta saran langkah selanjutnya. Jika pengguna bertanya hal umum, jawab seperti biasa.`;
    }

    const model = genAI.getGenerativeModel({ 
      model: "gemini-flash-latest",
      systemInstruction: systemInstruction
    });
    
    // Konversi format history dari klien ke format Gemini
    const formattedHistory = history.map(msg => ({
      role: msg.role === 'ai' ? 'model' : 'user',
      parts: [{ text: msg.content }],
    }));

    const chat = model.startChat({
      history: formattedHistory
    });

    const result = await chat.sendMessage(newMessage);
    return result.response.text();
  } catch (error) {
    console.error("AI Chat Error:", error);
    throw error;
  }
};

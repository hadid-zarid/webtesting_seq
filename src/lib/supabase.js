import { createClient } from '@supabase/supabase-js';

// Retrieve credentials from Vite environment variables
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || '';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null;

// Initial tasks fallback list
export const DEFAULT_TASKS = [
  {
    id: 1,
    title: "Login ke Aplikasi SI BAPAK",
    instruction: "Anda adalah seorang paralegal yang baru pertama kali menggunakan aplikasi SI BAPAK di ponsel Anda. Silakan buka aplikasi dan lakukan login menggunakan akun paralegal yang sudah didaftarkan, hingga Anda berhasil masuk ke Dashboard Paralegal.",
    figmaNodeId: "2-1375",
    figmaFileKey: "SxF6aWo3DdXlIBYejVADHu",
    is_active: true
  },
  {
    id: 2,
    title: "Melihat & Memfilter Daftar Pengaduan/Kasus",
    instruction: "Anda ingin mengetahui kasus pengaduan mana saja yang statusnya masih 'Dalam Proses' dan mana yang sudah 'Selesai'. Silakan buka menu Kelola Data Kasus, lalu gunakan tab/filter yang tersedia untuk menampilkan daftar kasus sesuai masing-masing status tersebut.",
    figmaNodeId: "2-2439",
    figmaFileKey: "SxF6aWo3DdXlIBYejVADHu",
    is_active: true
  },
  {
    id: 3,
    title: "Melihat Detail Kasus & Memperbarui Progres Kasus",
    instruction: "Salah satu kasus pengaduan yang Anda tangani sudah ada perkembangan baru. Silakan buka detail salah satu kasus dari daftar, lalu perbarui progres/status penanganan kasus tersebut sesuai perkembangan terbaru.",
    figmaNodeId: "2-11190",
    figmaFileKey: "SxF6aWo3DdXlIBYejVADHu",
    is_active: true
  },
  {
    id: 4,
    title: "Melakukan Chat dengan Masyarakat Terkait Kasus",
    instruction: "Anda perlu menghubungi masyarakat pelapor untuk menanyakan informasi tambahan terkait kasusnya. Silakan buka menu Chat, pilih percakapan dengan masyarakat terkait, lalu kirimkan pesan kepadanya.",
    figmaNodeId: "2-8499",
    figmaFileKey: "SxF6aWo3DdXlIBYejVADHu",
    is_active: true
  },
  {
    id: 5,
    title: "Menambahkan Kegiatan Baru (Kelola Kegiatan)",
    instruction: "Anda dijadwalkan melakukan kegiatan pendampingan hukum minggu depan. Silakan buka menu Kegiatan, lalu tambahkan kegiatan baru dengan mengisi detail kegiatan tersebut (judul, tanggal, dan lokasi).",
    figmaNodeId: "2-13459",
    figmaFileKey: "SxF6aWo3DdXlIBYejVADHu",
    is_active: true
  },
  {
    id: 6,
    title: "Melihat & Mengedit Profil",
    instruction: "Nomor telepon Anda yang terdaftar sudah tidak aktif. Silakan buka menu Profile, lalu perbarui informasi profil Anda (misalnya nomor telepon) hingga tersimpan.",
    figmaNodeId: "2-9316",
    figmaFileKey: "SxF6aWo3DdXlIBYejVADHu",
    is_active: true
  },
  {
    id: 7,
    title: "Melihat Notifikasi",
    instruction: "Anda ingin memastikan tidak ada kasus atau pesan baru yang belum Anda tanggapi. Silakan buka Halaman Notifikasi, lalu periksa notifikasi mana saja yang belum dibaca.",
    figmaNodeId: "2-10560",
    figmaFileKey: "SxF6aWo3DdXlIBYejVADHu",
    is_active: true
  }
];

// Helper: Save Submission
export async function saveSubmission(submissionData) {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from('test_submissions')
      .insert([
        {
          respondent_name: submissionData.nama,
          posbankum_location: submissionData.lokasi,
          test_date: submissionData.tanggal,
          overall_score: submissionData.overallScore,
          overall_note: submissionData.overallNote,
          task_responses: submissionData.taskResponses
        }
      ])
      .select();

    if (error) {
      console.error('Supabase Save Error:', error);
      throw error;
    }
    return { data, isLocal: false };
  } else {
    // LocalStorage Fallback Mode
    const localData = JSON.parse(localStorage.getItem('sibapak_submissions') || '[]');
    const newEntry = {
      id: 'local_' + Date.now(),
      created_at: new Date().toISOString(),
      respondent_name: submissionData.nama,
      posbankum_location: submissionData.lokasi,
      test_date: submissionData.tanggal,
      overall_score: submissionData.overallScore,
      overall_note: submissionData.overallNote,
      task_responses: submissionData.taskResponses
    };
    localData.unshift(newEntry);
    localStorage.setItem('sibapak_submissions', JSON.stringify(localData));
    return { data: [newEntry], isLocal: true };
  }
}

// Helper: Fetch All Submissions
export async function fetchSubmissions() {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from('test_submissions')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Supabase Fetch Error:', error);
      throw error;
    }
    return data || [];
  } else {
    // LocalStorage Fallback Mode
    const localData = JSON.parse(localStorage.getItem('sibapak_submissions') || '[]');
    return localData;
  }
}

// Helper: Delete Submission
export async function deleteSubmission(id) {
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase
      .from('test_submissions')
      .delete()
      .eq('id', id);

    if (error) {
      console.error('Supabase Delete Error:', error);
      throw error;
    }
    return true;
  } else {
    let localData = JSON.parse(localStorage.getItem('sibapak_submissions') || '[]');
    localData = localData.filter(item => item.id !== id);
    localStorage.setItem('sibapak_submissions', JSON.stringify(localData));
    return true;
  }
}

// Helper: Fetch Tasks
export async function fetchTasks() {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from('usability_tasks')
      .select('*')
      .order('task_order', { ascending: true });

    if (!error && data && data.length > 0) {
      return data;
    }
  }
  // Fallback to local / default list
  const stored = localStorage.getItem('sibapak_tasks');
  if (stored) {
    return JSON.parse(stored);
  }
  return DEFAULT_TASKS;
}

// Helper: Save Tasks (Admin)
export async function saveTasks(tasks) {
  if (isSupabaseConfigured && supabase) {
    // Upsert or update table
    const { data, error } = await supabase
      .from('usability_tasks')
      .upsert(tasks, { onConflict: 'id' });
    if (error) console.error('Supabase Save Tasks Error:', error);
  }
  localStorage.setItem('sibapak_tasks', JSON.stringify(tasks));
  return true;
}

// Helper: Fetch Profile
export async function fetchProfile(userId) {
  if (isSupabaseConfigured && supabase && userId) {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single();
    if (!error) return data;
  }
  return null;
}

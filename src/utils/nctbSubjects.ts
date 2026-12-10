import { Subject } from '../types';

export const NCTB_EARLY_CHILDHOOD_SUBJECTS: Subject[] = [
  // Nursery
  { id: 'sub_nur_ban', code: '001', nameEn: 'Bangla (Oral & Writing)', nameBn: 'বাংলা (মৌখিক ও লিখন)', className: 'Nursery', fullMarks: 50, passMarks: 17, writtenMarks: 35, oralMarks: 15 },
  { id: 'sub_nur_eng', code: '002', nameEn: 'English (Alphabet & Rhymes)', nameBn: 'ইংরেজি (বর্ণমালা ও ছড়া)', className: 'Nursery', fullMarks: 50, passMarks: 17, writtenMarks: 35, oralMarks: 15 },
  { id: 'sub_nur_mat', code: '003', nameEn: 'Elementary Mathematics', nameBn: 'প্রাথমিক গণিত', className: 'Nursery', fullMarks: 50, passMarks: 17, writtenMarks: 35, oralMarks: 15 },
  { id: 'sub_nur_art', code: '004', nameEn: 'Drawing & Coloring', nameBn: 'অঙ্কন ও রঙ করা', className: 'Nursery', fullMarks: 50, passMarks: 17, writtenMarks: 50 },

  // KG
  { id: 'sub_kg_ban', code: '011', nameEn: 'Bangla Sahitto', nameBn: 'বাংলা সাহিত্য', className: 'KG', fullMarks: 100, passMarks: 33, writtenMarks: 70, oralMarks: 30 },
  { id: 'sub_kg_eng', code: '012', nameEn: 'English For Today & Rhymes', nameBn: 'ইংরেজি ও রাইমস', className: 'KG', fullMarks: 100, passMarks: 33, writtenMarks: 70, oralMarks: 30 },
  { id: 'sub_kg_mat', code: '013', nameEn: 'Mathematics & Mental Math', nameBn: 'গণিত ও নামতা', className: 'KG', fullMarks: 100, passMarks: 33, writtenMarks: 80, oralMarks: 20 },
  { id: 'sub_kg_gk', code: '014', nameEn: 'General Knowledge & Arabic/Moral', nameBn: 'সাধারণ জ্ঞান ও নৈতিক শিক্ষা', className: 'KG', fullMarks: 50, passMarks: 17, writtenMarks: 30, oralMarks: 20 },
  { id: 'sub_kg_art', code: '015', nameEn: 'Art & Craft', nameBn: 'চিত্রাঙ্কন', className: 'KG', fullMarks: 50, passMarks: 17, writtenMarks: 50 },
];

export const NCTB_CLASS_1_TO_10_SUBJECTS: Subject[] = [
  // ========================
  // Class 1 (NCTB Primary)
  // ========================
  { id: 'sub_1_ban', code: '101', nameEn: 'Amar Bangla Boi', nameBn: 'আমার বাংলা বই', className: 'Class 1', fullMarks: 100, passMarks: 33, writtenMarks: 80, oralMarks: 20 },
  { id: 'sub_1_eng', code: '102', nameEn: 'English For Today', nameBn: 'ইংলিশ ফর টুডে', className: 'Class 1', fullMarks: 100, passMarks: 33, writtenMarks: 80, oralMarks: 20 },
  { id: 'sub_1_mat', code: '103', nameEn: 'Elementary Mathematics', nameBn: 'প্রাথমিক গণিত', className: 'Class 1', fullMarks: 100, passMarks: 33, writtenMarks: 100 },
  { id: 'sub_1_rel', code: '104', nameEn: 'Religion & Moral Education', nameBn: 'ধর্ম ও নৈতিক শিক্ষা', className: 'Class 1', fullMarks: 50, passMarks: 17, writtenMarks: 35, oralMarks: 15 },
  { id: 'sub_1_env', code: '105', nameEn: 'Environment & General Knowledge', nameBn: 'পরিবেশ পরিচিতি ও সাধারণ জ্ঞান', className: 'Class 1', fullMarks: 50, passMarks: 17, writtenMarks: 35, oralMarks: 15 },
  { id: 'sub_1_art', code: '106', nameEn: 'Arts & Crafts (Drawing)', nameBn: 'চারু ও কারুকলা (অঙ্কন)', className: 'Class 1', fullMarks: 50, passMarks: 17, writtenMarks: 50 },

  // ========================
  // Class 2 (NCTB Primary)
  // ========================
  { id: 'sub_2_ban', code: '201', nameEn: 'Amar Bangla Boi', nameBn: 'আমার বাংলা বই', className: 'Class 2', fullMarks: 100, passMarks: 33, writtenMarks: 80, oralMarks: 20 },
  { id: 'sub_2_eng', code: '202', nameEn: 'English For Today', nameBn: 'ইংলিশ ফর টুডে', className: 'Class 2', fullMarks: 100, passMarks: 33, writtenMarks: 80, oralMarks: 20 },
  { id: 'sub_2_mat', code: '203', nameEn: 'Elementary Mathematics', nameBn: 'প্রাথমিক গণিত', className: 'Class 2', fullMarks: 100, passMarks: 33, writtenMarks: 100 },
  { id: 'sub_2_rel', code: '204', nameEn: 'Religion & Moral Education', nameBn: 'ধর্ম ও নৈতিক শিক্ষা', className: 'Class 2', fullMarks: 50, passMarks: 17, writtenMarks: 35, oralMarks: 15 },
  { id: 'sub_2_env', code: '205', nameEn: 'Environment & General Knowledge', nameBn: 'পরিবেশ পরিচিতি ও সাধারণ জ্ঞান', className: 'Class 2', fullMarks: 50, passMarks: 17, writtenMarks: 35, oralMarks: 15 },
  { id: 'sub_2_art', code: '206', nameEn: 'Arts & Crafts (Drawing)', nameBn: 'চারু ও কারুকলা (অঙ্কন)', className: 'Class 2', fullMarks: 50, passMarks: 17, writtenMarks: 50 },

  // ========================
  // Class 3 (NCTB Primary)
  // ========================
  { id: 'sub_3_ban', code: '301', nameEn: 'Bangla (Amar Bangla Boi)', nameBn: 'বাংলা (আমার বাংলা বই)', className: 'Class 3', fullMarks: 100, passMarks: 33, writtenMarks: 100 },
  { id: 'sub_3_eng', code: '302', nameEn: 'English (English For Today)', nameBn: 'ইংরেজি (ইংলিশ ফর টুডে)', className: 'Class 3', fullMarks: 100, passMarks: 33, writtenMarks: 100 },
  { id: 'sub_3_mat', code: '303', nameEn: 'Elementary Mathematics', nameBn: 'প্রাথমিক গণিত', className: 'Class 3', fullMarks: 100, passMarks: 33, writtenMarks: 100 },
  { id: 'sub_3_sci', code: '304', nameEn: 'Elementary Science', nameBn: 'প্রাথমিক বিজ্ঞান', className: 'Class 3', fullMarks: 100, passMarks: 33, writtenMarks: 100 },
  { id: 'sub_3_bgs', code: '305', nameEn: 'Bangladesh & Global Studies', nameBn: 'বাংলাদেশ ও বিশ্বপরিচয়', className: 'Class 3', fullMarks: 100, passMarks: 33, writtenMarks: 100 },
  { id: 'sub_3_rel', code: '306', nameEn: 'Islam & Moral Education', nameBn: 'ইসলাম ও নৈতিক শিক্ষা', className: 'Class 3', fullMarks: 100, passMarks: 33, writtenMarks: 100 },
  { id: 'sub_3_hin', code: '307', nameEn: 'Hindu Religion & Moral Education', nameBn: 'হিন্দু ধর্ম ও নৈতিক শিক্ষা', className: 'Class 3', fullMarks: 100, passMarks: 33, writtenMarks: 100 },
  { id: 'sub_3_bud', code: '308', nameEn: 'Buddhist Religion & Moral Education', nameBn: 'বৌদ্ধ ধর্ম ও নৈতিক শিক্ষা', className: 'Class 3', fullMarks: 100, passMarks: 33, writtenMarks: 100 },
  { id: 'sub_3_chr', code: '309', nameEn: 'Christian Religion & Moral Education', nameBn: 'খ্রিস্টধর্ম ও নৈতিক শিক্ষা', className: 'Class 3', fullMarks: 100, passMarks: 33, writtenMarks: 100 },
  { id: 'sub_3_art', code: '310', nameEn: 'Arts & Crafts', nameBn: 'চারু ও কারুকলা', className: 'Class 3', fullMarks: 50, passMarks: 17, writtenMarks: 50 },

  // ========================
  // Class 4 (NCTB Primary)
  // ========================
  { id: 'sub_4_ban', code: '401', nameEn: 'Bangla (Amar Bangla Boi)', nameBn: 'বাংলা (আমার বাংলা বই)', className: 'Class 4', fullMarks: 100, passMarks: 33, writtenMarks: 100 },
  { id: 'sub_4_eng', code: '402', nameEn: 'English (English For Today)', nameBn: 'ইংরেজি (ইংলিশ ফর টুডে)', className: 'Class 4', fullMarks: 100, passMarks: 33, writtenMarks: 100 },
  { id: 'sub_4_mat', code: '403', nameEn: 'Elementary Mathematics', nameBn: 'প্রাথমিক গণিত', className: 'Class 4', fullMarks: 100, passMarks: 33, writtenMarks: 100 },
  { id: 'sub_4_sci', code: '404', nameEn: 'Elementary Science', nameBn: 'প্রাথমিক বিজ্ঞান', className: 'Class 4', fullMarks: 100, passMarks: 33, writtenMarks: 100 },
  { id: 'sub_4_bgs', code: '405', nameEn: 'Bangladesh & Global Studies', nameBn: 'বাংলাদেশ ও বিশ্বপরিচয়', className: 'Class 4', fullMarks: 100, passMarks: 33, writtenMarks: 100 },
  { id: 'sub_4_rel', code: '406', nameEn: 'Islam & Moral Education', nameBn: 'ইসলাম ও নৈতিক শিক্ষা', className: 'Class 4', fullMarks: 100, passMarks: 33, writtenMarks: 100 },
  { id: 'sub_4_hin', code: '407', nameEn: 'Hindu Religion & Moral Education', nameBn: 'হিন্দু ধর্ম ও নৈতিক শিক্ষা', className: 'Class 4', fullMarks: 100, passMarks: 33, writtenMarks: 100 },
  { id: 'sub_4_bud', code: '408', nameEn: 'Buddhist Religion & Moral Education', nameBn: 'বৌদ্ধ ধর্ম ও নৈতিক শিক্ষা', className: 'Class 4', fullMarks: 100, passMarks: 33, writtenMarks: 100 },
  { id: 'sub_4_chr', code: '409', nameEn: 'Christian Religion & Moral Education', nameBn: 'খ্রিস্টধর্ম ও নৈতিক শিক্ষা', className: 'Class 4', fullMarks: 100, passMarks: 33, writtenMarks: 100 },
  { id: 'sub_4_art', code: '410', nameEn: 'Arts & Crafts', nameBn: 'চারু ও কারুকলা', className: 'Class 4', fullMarks: 50, passMarks: 17, writtenMarks: 50 },

  // ========================
  // Class 5 (NCTB Primary)
  // ========================
  { id: 'sub_5_ban', code: '501', nameEn: 'Bangla (Amar Bangla Boi)', nameBn: 'বাংলা (আমার বাংলা বই)', className: 'Class 5', fullMarks: 100, passMarks: 33, writtenMarks: 100 },
  { id: 'sub_5_eng', code: '502', nameEn: 'English (English For Today)', nameBn: 'ইংরেজি (ইংলিশ ফর টুডে)', className: 'Class 5', fullMarks: 100, passMarks: 33, writtenMarks: 100 },
  { id: 'sub_5_mat', code: '503', nameEn: 'Elementary Mathematics', nameBn: 'প্রাথমিক গণিত', className: 'Class 5', fullMarks: 100, passMarks: 33, writtenMarks: 100 },
  { id: 'sub_5_sci', code: '504', nameEn: 'Elementary Science', nameBn: 'প্রাথমিক বিজ্ঞান', className: 'Class 5', fullMarks: 100, passMarks: 33, writtenMarks: 100 },
  { id: 'sub_5_bgs', code: '505', nameEn: 'Bangladesh & Global Studies', nameBn: 'বাংলাদেশ ও বিশ্বপরিচয়', className: 'Class 5', fullMarks: 100, passMarks: 33, writtenMarks: 100 },
  { id: 'sub_5_rel', code: '506', nameEn: 'Islam & Moral Education', nameBn: 'ইসলাম ও নৈতিক শিক্ষা', className: 'Class 5', fullMarks: 100, passMarks: 33, writtenMarks: 100 },
  { id: 'sub_5_hin', code: '507', nameEn: 'Hindu Religion & Moral Education', nameBn: 'হিন্দু ধর্ম ও নৈতিক শিক্ষা', className: 'Class 5', fullMarks: 100, passMarks: 33, writtenMarks: 100 },
  { id: 'sub_5_bud', code: '508', nameEn: 'Buddhist Religion & Moral Education', nameBn: 'বৌদ্ধ ধর্ম ও নৈতিক শিক্ষা', className: 'Class 5', fullMarks: 100, passMarks: 33, writtenMarks: 100 },
  { id: 'sub_5_chr', code: '509', nameEn: 'Christian Religion & Moral Education', nameBn: 'খ্রিস্টধর্ম ও নৈতিক শিক্ষা', className: 'Class 5', fullMarks: 100, passMarks: 33, writtenMarks: 100 },
  { id: 'sub_5_art', code: '510', nameEn: 'Arts & Crafts', nameBn: 'চারু ও কারুকলা', className: 'Class 5', fullMarks: 50, passMarks: 17, writtenMarks: 50 },

  // ========================
  // Class 6 (NCTB Junior Secondary)
  // ========================
  { id: 'sub_6_ban', code: '061', nameEn: 'Bangla 1st Paper (Charupath)', nameBn: 'বাংলা ১ম পত্র (চারুপাঠ)', className: 'Class 6', fullMarks: 100, passMarks: 33, writtenMarks: 70, mcqMarks: 30 },
  { id: 'sub_6_ban2', code: '067', nameEn: 'Bangla 2nd Paper (Grammar & Composition)', nameBn: 'বাংলা ২য় পত্র (ব্যাকরণ ও নির্মিতি)', className: 'Class 6', fullMarks: 50, passMarks: 17, writtenMarks: 35, mcqMarks: 15 },
  { id: 'sub_6_eng', code: '062', nameEn: 'English 1st Paper (English For Today)', nameBn: 'ইংরেজি ১ম পত্র', className: 'Class 6', fullMarks: 100, passMarks: 33, writtenMarks: 100 },
  { id: 'sub_6_eng2', code: '068', nameEn: 'English 2nd Paper (Grammar & Composition)', nameBn: 'ইংরেজি ২য় পত্র', className: 'Class 6', fullMarks: 50, passMarks: 17, writtenMarks: 50 },
  { id: 'sub_6_mat', code: '063', nameEn: 'Mathematics', nameBn: 'গণিত', className: 'Class 6', fullMarks: 100, passMarks: 33, writtenMarks: 70, mcqMarks: 30 },
  { id: 'sub_6_sci', code: '064', nameEn: 'General Science', nameBn: 'বিজ্ঞান (সাধারণ বিজ্ঞান)', className: 'Class 6', fullMarks: 100, passMarks: 33, writtenMarks: 70, mcqMarks: 30 },
  { id: 'sub_6_bgs', code: '065', nameEn: 'Bangladesh & Global Studies', nameBn: 'বাংলাদেশ ও বিশ্বপরিচয়', className: 'Class 6', fullMarks: 100, passMarks: 33, writtenMarks: 70, mcqMarks: 30 },
  { id: 'sub_6_ict', code: '066', nameEn: 'Information & Communication Technology (ICT)', nameBn: 'তথ্য ও যোগাযোগ প্রযুক্তি (আইসিটি)', className: 'Class 6', fullMarks: 50, passMarks: 17, writtenMarks: 25, practicalMarks: 25 },
  { id: 'sub_6_isl', code: '069', nameEn: 'Islam & Moral Education', nameBn: 'ইসলাম ও নৈতিক শিক্ষা', className: 'Class 6', fullMarks: 100, passMarks: 33, writtenMarks: 70, mcqMarks: 30 },
  { id: 'sub_6_hin', code: '070', nameEn: 'Hindu Religion & Moral Education', nameBn: 'হিন্দু ধর্ম ও নৈতিক শিক্ষা', className: 'Class 6', fullMarks: 100, passMarks: 33, writtenMarks: 70, mcqMarks: 30 },
  { id: 'sub_6_bud', code: '071', nameEn: 'Buddhist Religion & Moral Education', nameBn: 'বৌদ্ধ ধর্ম ও নৈতিক শিক্ষা', className: 'Class 6', fullMarks: 100, passMarks: 33, writtenMarks: 70, mcqMarks: 30 },
  { id: 'sub_6_chr', code: '072', nameEn: 'Christian Religion & Moral Education', nameBn: 'খ্রিস্টধর্ম ও নৈতিক শিক্ষা', className: 'Class 6', fullMarks: 100, passMarks: 33, writtenMarks: 70, mcqMarks: 30 },
  { id: 'sub_6_agr', code: '073', nameEn: 'Agriculture Studies', nameBn: 'কৃষিশিক্ষা', className: 'Class 6', fullMarks: 100, passMarks: 33, writtenMarks: 50, mcqMarks: 25, practicalMarks: 25 },
  { id: 'sub_6_hom', code: '074', nameEn: 'Home Science', nameBn: 'গার্হস্থ্য বিজ্ঞান', className: 'Class 6', fullMarks: 100, passMarks: 33, writtenMarks: 50, mcqMarks: 25, practicalMarks: 25 },
  { id: 'sub_6_pe', code: '075', nameEn: 'Physical Education & Health', nameBn: 'শারীরিক শিক্ষা ও স্বাস্থ্য', className: 'Class 6', fullMarks: 50, passMarks: 17, writtenMarks: 25, practicalMarks: 25 },
  { id: 'sub_6_art', code: '076', nameEn: 'Arts & Crafts', nameBn: 'চারু ও কারুকলা', className: 'Class 6', fullMarks: 50, passMarks: 17, writtenMarks: 25, practicalMarks: 25 },
  { id: 'sub_6_wle', code: '077', nameEn: 'Work & Life Oriented Education', nameBn: 'কর্ম ও জীবনমুখী শিক্ষা', className: 'Class 6', fullMarks: 50, passMarks: 17, writtenMarks: 25, practicalMarks: 25 },

  // ========================
  // Class 7 (NCTB Junior Secondary)
  // ========================
  { id: 'sub_7_ban', code: '071', nameEn: 'Bangla 1st Paper (Saptabarna)', nameBn: 'বাংলা ১ম পত্র (সপ্তবর্ণা)', className: 'Class 7', fullMarks: 100, passMarks: 33, writtenMarks: 70, mcqMarks: 30 },
  { id: 'sub_7_ban2', code: '076', nameEn: 'Bangla 2nd Paper (Grammar & Composition)', nameBn: 'বাংলা ২য় পত্র (ব্যাকরণ ও নির্মিতি)', className: 'Class 7', fullMarks: 50, passMarks: 17, writtenMarks: 35, mcqMarks: 15 },
  { id: 'sub_7_eng', code: '072', nameEn: 'English 1st Paper (English For Today)', nameBn: 'ইংরেজি ১ম পত্র', className: 'Class 7', fullMarks: 100, passMarks: 33, writtenMarks: 100 },
  { id: 'sub_7_eng2', code: '077', nameEn: 'English 2nd Paper (Grammar & Composition)', nameBn: 'ইংরেজি ২য় পত্র', className: 'Class 7', fullMarks: 50, passMarks: 17, writtenMarks: 50 },
  { id: 'sub_7_mat', code: '073', nameEn: 'Mathematics', nameBn: 'গণিত', className: 'Class 7', fullMarks: 100, passMarks: 33, writtenMarks: 70, mcqMarks: 30 },
  { id: 'sub_7_sci', code: '074', nameEn: 'General Science', nameBn: 'বিজ্ঞান (সাধারণ বিজ্ঞান)', className: 'Class 7', fullMarks: 100, passMarks: 33, writtenMarks: 70, mcqMarks: 30 },
  { id: 'sub_7_bgs', code: '075', nameEn: 'Bangladesh & Global Studies', nameBn: 'বাংলাদেশ ও বিশ্বপরিচয়', className: 'Class 7', fullMarks: 100, passMarks: 33, writtenMarks: 70, mcqMarks: 30 },
  { id: 'sub_7_ict', code: '078', nameEn: 'Information & Communication Technology (ICT)', nameBn: 'তথ্য ও যোগাযোগ প্রযুক্তি (আইসিটি)', className: 'Class 7', fullMarks: 50, passMarks: 17, writtenMarks: 25, practicalMarks: 25 },
  { id: 'sub_7_isl', code: '079', nameEn: 'Islam & Moral Education', nameBn: 'ইসলাম ও নৈতিক শিক্ষা', className: 'Class 7', fullMarks: 100, passMarks: 33, writtenMarks: 70, mcqMarks: 30 },
  { id: 'sub_7_hin', code: '080', nameEn: 'Hindu Religion & Moral Education', nameBn: 'হিন্দু ধর্ম ও নৈতিক শিক্ষা', className: 'Class 7', fullMarks: 100, passMarks: 33, writtenMarks: 70, mcqMarks: 30 },
  { id: 'sub_7_bud', code: '081', nameEn: 'Buddhist Religion & Moral Education', nameBn: 'বৌদ্ধ ধর্ম ও নৈতিক শিক্ষা', className: 'Class 7', fullMarks: 100, passMarks: 33, writtenMarks: 70, mcqMarks: 30 },
  { id: 'sub_7_chr', code: '082', nameEn: 'Christian Religion & Moral Education', nameBn: 'খ্রিস্টধর্ম ও নৈতিক শিক্ষা', className: 'Class 7', fullMarks: 100, passMarks: 33, writtenMarks: 70, mcqMarks: 30 },
  { id: 'sub_7_agr', code: '083', nameEn: 'Agriculture Studies', nameBn: 'কৃষিশিক্ষা', className: 'Class 7', fullMarks: 100, passMarks: 33, writtenMarks: 50, mcqMarks: 25, practicalMarks: 25 },
  { id: 'sub_7_hom', code: '084', nameEn: 'Home Science', nameBn: 'গার্হস্থ্য বিজ্ঞান', className: 'Class 7', fullMarks: 100, passMarks: 33, writtenMarks: 50, mcqMarks: 25, practicalMarks: 25 },
  { id: 'sub_7_pe', code: '085', nameEn: 'Physical Education & Health', nameBn: 'শারীরিক শিক্ষা ও স্বাস্থ্য', className: 'Class 7', fullMarks: 50, passMarks: 17, writtenMarks: 25, practicalMarks: 25 },
  { id: 'sub_7_art', code: '086', nameEn: 'Arts & Crafts', nameBn: 'চারু ও কারুকলা', className: 'Class 7', fullMarks: 50, passMarks: 17, writtenMarks: 25, practicalMarks: 25 },
  { id: 'sub_7_wle', code: '087', nameEn: 'Work & Life Oriented Education', nameBn: 'কর্ম ও জীবনমুখী শিক্ষা', className: 'Class 7', fullMarks: 50, passMarks: 17, writtenMarks: 25, practicalMarks: 25 },

  // ========================
  // Class 8 (NCTB Junior Secondary / JSC)
  // ========================
  { id: 'sub_8_ban', code: '081', nameEn: 'Bangla 1st Paper (Sahitya Kanika)', nameBn: 'বাংলা ১ম পত্র (সাহিত্য কণিকা)', className: 'Class 8', fullMarks: 100, passMarks: 33, writtenMarks: 70, mcqMarks: 30 },
  { id: 'sub_8_ban2', code: '086', nameEn: 'Bangla 2nd Paper (Grammar & Composition)', nameBn: 'বাংলা ২য় পত্র (ব্যাকরণ ও নির্মিতি)', className: 'Class 8', fullMarks: 50, passMarks: 17, writtenMarks: 35, mcqMarks: 15 },
  { id: 'sub_8_eng', code: '082', nameEn: 'English 1st Paper (English For Today)', nameBn: 'ইংরেজি ১ম পত্র', className: 'Class 8', fullMarks: 100, passMarks: 33, writtenMarks: 100 },
  { id: 'sub_8_eng2', code: '087', nameEn: 'English 2nd Paper (Grammar & Composition)', nameBn: 'ইংরেজি ২য় পত্র', className: 'Class 8', fullMarks: 50, passMarks: 17, writtenMarks: 50 },
  { id: 'sub_8_mat', code: '083', nameEn: 'Mathematics', nameBn: 'গণিত', className: 'Class 8', fullMarks: 100, passMarks: 33, writtenMarks: 70, mcqMarks: 30 },
  { id: 'sub_8_sci', code: '084', nameEn: 'General Science', nameBn: 'বিজ্ঞান (সাধারণ বিজ্ঞান)', className: 'Class 8', fullMarks: 100, passMarks: 33, writtenMarks: 70, mcqMarks: 30 },
  { id: 'sub_8_bgs', code: '085', nameEn: 'Bangladesh & Global Studies', nameBn: 'বাংলাদেশ ও বিশ্বপরিচয়', className: 'Class 8', fullMarks: 100, passMarks: 33, writtenMarks: 70, mcqMarks: 30 },
  { id: 'sub_8_ict', code: '088', nameEn: 'Information & Communication Technology (ICT)', nameBn: 'তথ্য ও যোগাযোগ প্রযুক্তি (আইসিটি)', className: 'Class 8', fullMarks: 50, passMarks: 17, writtenMarks: 25, practicalMarks: 25 },
  { id: 'sub_8_isl', code: '089', nameEn: 'Islam & Moral Education', nameBn: 'ইসলাম ও নৈতিক শিক্ষা', className: 'Class 8', fullMarks: 100, passMarks: 33, writtenMarks: 70, mcqMarks: 30 },
  { id: 'sub_8_hin', code: '090', nameEn: 'Hindu Religion & Moral Education', nameBn: 'হিন্দু ধর্ম ও নৈতিক শিক্ষা', className: 'Class 8', fullMarks: 100, passMarks: 33, writtenMarks: 70, mcqMarks: 30 },
  { id: 'sub_8_bud', code: '091', nameEn: 'Buddhist Religion & Moral Education', nameBn: 'বৌদ্ধ ধর্ম ও নৈতিক শিক্ষা', className: 'Class 8', fullMarks: 100, passMarks: 33, writtenMarks: 70, mcqMarks: 30 },
  { id: 'sub_8_chr', code: '092', nameEn: 'Christian Religion & Moral Education', nameBn: 'খ্রিস্টধর্ম ও নৈতিক শিক্ষা', className: 'Class 8', fullMarks: 100, passMarks: 33, writtenMarks: 70, mcqMarks: 30 },
  { id: 'sub_8_agr', code: '093', nameEn: 'Agriculture Studies', nameBn: 'কৃষিশিক্ষা', className: 'Class 8', fullMarks: 100, passMarks: 33, writtenMarks: 50, mcqMarks: 25, practicalMarks: 25 },
  { id: 'sub_8_hom', code: '094', nameEn: 'Home Science', nameBn: 'গার্হস্থ্য বিজ্ঞান', className: 'Class 8', fullMarks: 100, passMarks: 33, writtenMarks: 50, mcqMarks: 25, practicalMarks: 25 },
  { id: 'sub_8_pe', code: '095', nameEn: 'Physical Education & Health', nameBn: 'শারীরিক শিক্ষা ও স্বাস্থ্য', className: 'Class 8', fullMarks: 50, passMarks: 17, writtenMarks: 25, practicalMarks: 25 },
  { id: 'sub_8_art', code: '096', nameEn: 'Arts & Crafts', nameBn: 'চারু ও কারুকলা', className: 'Class 8', fullMarks: 50, passMarks: 17, writtenMarks: 25, practicalMarks: 25 },
  { id: 'sub_8_wle', code: '097', nameEn: 'Work & Life Oriented Education', nameBn: 'কর্ম ও জীবনমুখী শিক্ষা', className: 'Class 8', fullMarks: 50, passMarks: 17, writtenMarks: 25, practicalMarks: 25 },

  // ========================
  // Class 9 (NCTB Secondary / SSC)
  // ========================
  // Compulsory Subjects
  { id: 'sub_9_ban', code: '101', nameEn: 'Bangla 1st Paper', nameBn: 'বাংলা ১ম পত্র', className: 'Class 9', fullMarks: 100, passMarks: 33, writtenMarks: 70, mcqMarks: 30 },
  { id: 'sub_9_ban2', code: '102', nameEn: 'Bangla 2nd Paper', nameBn: 'বাংলা ২য় পত্র', className: 'Class 9', fullMarks: 100, passMarks: 33, writtenMarks: 70, mcqMarks: 30 },
  { id: 'sub_9_eng', code: '107', nameEn: 'English 1st Paper', nameBn: 'ইংরেজি ১ম পত্র', className: 'Class 9', fullMarks: 100, passMarks: 33, writtenMarks: 100 },
  { id: 'sub_9_eng2', code: '108', nameEn: 'English 2nd Paper', nameBn: 'ইংরেজি ২য় পত্র', className: 'Class 9', fullMarks: 100, passMarks: 33, writtenMarks: 100 },
  { id: 'sub_9_mat', code: '109', nameEn: 'General Mathematics', nameBn: 'সাধারণ গণিত', className: 'Class 9', fullMarks: 100, passMarks: 33, writtenMarks: 70, mcqMarks: 30 },
  { id: 'sub_9_bgs', code: '150', nameEn: 'Bangladesh & Global Studies', nameBn: 'বাংলাদেশ ও বিশ্বপরিচয়', className: 'Class 9', fullMarks: 100, passMarks: 33, writtenMarks: 70, mcqMarks: 30 },
  { id: 'sub_9_ict', code: '154', nameEn: 'ICT', nameBn: 'তথ্য ও যোগাযোগ প্রযুক্তি', className: 'Class 9', fullMarks: 50, passMarks: 17, writtenMarks: 25, practicalMarks: 25 },
  { id: 'sub_9_isl', code: '111', nameEn: 'Islam & Moral Education', nameBn: 'ইসলাম ও নৈতিক শিক্ষা', className: 'Class 9', fullMarks: 100, passMarks: 33, writtenMarks: 70, mcqMarks: 30 },
  { id: 'sub_9_hin', code: '112', nameEn: 'Hindu Religion & Moral Education', nameBn: 'হিন্দু ধর্ম ও নৈতিক শিক্ষা', className: 'Class 9', fullMarks: 100, passMarks: 33, writtenMarks: 70, mcqMarks: 30 },
  { id: 'sub_9_bud', code: '113', nameEn: 'Buddhist Religion & Moral Education', nameBn: 'বৌদ্ধ ধর্ম ও নৈতিক শিক্ষা', className: 'Class 9', fullMarks: 100, passMarks: 33, writtenMarks: 70, mcqMarks: 30 },
  { id: 'sub_9_chr', code: '114', nameEn: 'Christian Religion & Moral Education', nameBn: 'খ্রিস্টধর্ম ও নৈতিক শিক্ষা', className: 'Class 9', fullMarks: 100, passMarks: 33, writtenMarks: 70, mcqMarks: 30 },
  { id: 'sub_9_pe', code: '147', nameEn: 'Physical Education, Health Science & Sports', nameBn: 'শারীরিক শিক্ষা, স্বাস্থ্যবিজ্ঞান ও খেলাধুলা', className: 'Class 9', fullMarks: 100, passMarks: 33, writtenMarks: 50, mcqMarks: 25, practicalMarks: 25 },
  { id: 'sub_9_car', code: '156', nameEn: 'Career Education', nameBn: 'ক্যারিয়ার শিক্ষা', className: 'Class 9', fullMarks: 50, passMarks: 17, writtenMarks: 25, practicalMarks: 25 },
  { id: 'sub_9_agr', code: '134', nameEn: 'Agriculture Studies', nameBn: 'কৃষিশিক্ষা', className: 'Class 9', fullMarks: 100, passMarks: 33, writtenMarks: 50, mcqMarks: 25, practicalMarks: 25, isOptional: true },
  { id: 'sub_9_hom', code: '151', nameEn: 'Home Science', nameBn: 'গার্হস্থ্য বিজ্ঞান', className: 'Class 9', fullMarks: 100, passMarks: 33, writtenMarks: 50, mcqMarks: 25, practicalMarks: 25, isOptional: true },
  // Science Group
  { id: 'sub_9_phy', code: '136', nameEn: 'Physics', nameBn: 'পদার্থবিজ্ঞান', className: 'Class 9', group: 'Science', fullMarks: 100, passMarks: 33, writtenMarks: 50, mcqMarks: 25, practicalMarks: 25 },
  { id: 'sub_9_che', code: '137', nameEn: 'Chemistry', nameBn: 'রসায়ন', className: 'Class 9', group: 'Science', fullMarks: 100, passMarks: 33, writtenMarks: 50, mcqMarks: 25, practicalMarks: 25 },
  { id: 'sub_9_bio', code: '138', nameEn: 'Biology', nameBn: 'জীববিজ্ঞান', className: 'Class 9', group: 'Science', fullMarks: 100, passMarks: 33, writtenMarks: 50, mcqMarks: 25, practicalMarks: 25 },
  { id: 'sub_9_hmt', code: '126', nameEn: 'Higher Mathematics', nameBn: 'উচ্চতর গণিত', className: 'Class 9', group: 'Science', fullMarks: 100, passMarks: 33, writtenMarks: 50, mcqMarks: 25, practicalMarks: 25 },
  // Business Studies / Commerce Group
  { id: 'sub_9_acc', code: '146', nameEn: 'Accounting', nameBn: 'হিসাববিজ্ঞান', className: 'Class 9', group: 'Commerce', fullMarks: 100, passMarks: 33, writtenMarks: 70, mcqMarks: 30 },
  { id: 'sub_9_fin', code: '152', nameEn: 'Finance & Banking', nameBn: 'ফিন্যান্স ও ব্যাংকিং', className: 'Class 9', group: 'Commerce', fullMarks: 100, passMarks: 33, writtenMarks: 70, mcqMarks: 30 },
  { id: 'sub_9_bue', code: '143', nameEn: 'Business Entrepreneurship', nameBn: 'ব্যবসায় উদ্যোগ', className: 'Class 9', group: 'Commerce', fullMarks: 100, passMarks: 33, writtenMarks: 70, mcqMarks: 30 },
  { id: 'sub_9_sci_com', code: '127', nameEn: 'General Science', nameBn: 'সাধারণ বিজ্ঞান', className: 'Class 9', group: 'Commerce', fullMarks: 100, passMarks: 33, writtenMarks: 70, mcqMarks: 30 },
  // Humanities / Arts Group
  { id: 'sub_9_his', code: '153', nameEn: 'History of BD & World Civilization', nameBn: 'বাংলাদেশের ইতিহাস ও বিশ্বসভ্যতা', className: 'Class 9', group: 'Humanities', fullMarks: 100, passMarks: 33, writtenMarks: 70, mcqMarks: 30 },
  { id: 'sub_9_civ', code: '140', nameEn: 'Civics & Citizenship', nameBn: 'পৌরনীতি ও নাগরিকতা', className: 'Class 9', group: 'Humanities', fullMarks: 100, passMarks: 33, writtenMarks: 70, mcqMarks: 30 },
  { id: 'sub_9_geo', code: '110', nameEn: 'Geography & Environment', nameBn: 'ভূগোল ও পরিবেশ', className: 'Class 9', group: 'Humanities', fullMarks: 100, passMarks: 33, writtenMarks: 70, mcqMarks: 30 },
  { id: 'sub_9_eco', code: '141', nameEn: 'Economics', nameBn: 'অর্থনীতি', className: 'Class 9', group: 'Humanities', fullMarks: 100, passMarks: 33, writtenMarks: 70, mcqMarks: 30 },
  { id: 'sub_9_sci_hum', code: '127', nameEn: 'General Science', nameBn: 'সাধারণ বিজ্ঞান', className: 'Class 9', group: 'Humanities', fullMarks: 100, passMarks: 33, writtenMarks: 70, mcqMarks: 30 },
  // Vocational Group
  { id: 'sub_9_tr1', code: '191', nameEn: 'Vocational Trade I (Electrical / IT)', nameBn: 'ট্রেড ১ (ইলেকট্রিক্যাল ও আইটি)', className: 'Class 9', group: 'Vocational', fullMarks: 100, passMarks: 33, writtenMarks: 50, mcqMarks: 25, practicalMarks: 25 },
  { id: 'sub_9_tr2', code: '192', nameEn: 'Vocational Trade II (Computer Tech)', nameBn: 'ট্রেড ২ (কম্পিউটার টেকনোলজি)', className: 'Class 9', group: 'Vocational', fullMarks: 100, passMarks: 33, writtenMarks: 50, mcqMarks: 25, practicalMarks: 25 },

  // ========================
  // Class 10 (NCTB Secondary / SSC)
  // ========================
  // Compulsory Subjects
  { id: 'sub_10_ban', code: '101', nameEn: 'Bangla 1st Paper', nameBn: 'বাংলা ১ম পত্র', className: 'Class 10', fullMarks: 100, passMarks: 33, writtenMarks: 70, mcqMarks: 30 },
  { id: 'sub_10_ban2', code: '102', nameEn: 'Bangla 2nd Paper', nameBn: 'বাংলা ২য় পত্র', className: 'Class 10', fullMarks: 100, passMarks: 33, writtenMarks: 70, mcqMarks: 30 },
  { id: 'sub_10_eng', code: '107', nameEn: 'English 1st Paper', nameBn: 'ইংরেজি ১ম পত্র', className: 'Class 10', fullMarks: 100, passMarks: 33, writtenMarks: 100 },
  { id: 'sub_10_eng2', code: '108', nameEn: 'English 2nd Paper', nameBn: 'ইংরেজি ২য় পত্র', className: 'Class 10', fullMarks: 100, passMarks: 33, writtenMarks: 100 },
  { id: 'sub_10_mat', code: '109', nameEn: 'General Mathematics', nameBn: 'সাধারণ গণিত', className: 'Class 10', fullMarks: 100, passMarks: 33, writtenMarks: 70, mcqMarks: 30 },
  { id: 'sub_10_bgs', code: '150', nameEn: 'Bangladesh & Global Studies', nameBn: 'বাংলাদেশ ও বিশ্বপরিচয়', className: 'Class 10', fullMarks: 100, passMarks: 33, writtenMarks: 70, mcqMarks: 30 },
  { id: 'sub_10_ict', code: '154', nameEn: 'ICT', nameBn: 'তথ্য ও যোগাযোগ প্রযুক্তি', className: 'Class 10', fullMarks: 50, passMarks: 17, writtenMarks: 25, practicalMarks: 25 },
  { id: 'sub_10_isl', code: '111', nameEn: 'Islam & Moral Education', nameBn: 'ইসলাম ও নৈতিক শিক্ষা', className: 'Class 10', fullMarks: 100, passMarks: 33, writtenMarks: 70, mcqMarks: 30 },
  { id: 'sub_10_hin', code: '112', nameEn: 'Hindu Religion & Moral Education', nameBn: 'হিন্দু ধর্ম ও নৈতিক শিক্ষা', className: 'Class 10', fullMarks: 100, passMarks: 33, writtenMarks: 70, mcqMarks: 30 },
  { id: 'sub_10_bud', code: '113', nameEn: 'Buddhist Religion & Moral Education', nameBn: 'বৌদ্ধ ধর্ম ও নৈতিক শিক্ষা', className: 'Class 10', fullMarks: 100, passMarks: 33, writtenMarks: 70, mcqMarks: 30 },
  { id: 'sub_10_chr', code: '114', nameEn: 'Christian Religion & Moral Education', nameBn: 'খ্রিস্টধর্ম ও নৈতিক শিক্ষা', className: 'Class 10', fullMarks: 100, passMarks: 33, writtenMarks: 70, mcqMarks: 30 },
  { id: 'sub_10_pe', code: '147', nameEn: 'Physical Education, Health Science & Sports', nameBn: 'শারীরিক শিক্ষা, স্বাস্থ্যবিজ্ঞান ও খেলাধুলা', className: 'Class 10', fullMarks: 100, passMarks: 33, writtenMarks: 50, mcqMarks: 25, practicalMarks: 25 },
  { id: 'sub_10_car', code: '156', nameEn: 'Career Education', nameBn: 'ক্যারিয়ার শিক্ষা', className: 'Class 10', fullMarks: 50, passMarks: 17, writtenMarks: 25, practicalMarks: 25 },
  { id: 'sub_10_agr', code: '134', nameEn: 'Agriculture Studies', nameBn: 'কৃষিশিক্ষা', className: 'Class 10', fullMarks: 100, passMarks: 33, writtenMarks: 50, mcqMarks: 25, practicalMarks: 25, isOptional: true },
  { id: 'sub_10_hom', code: '151', nameEn: 'Home Science', nameBn: 'গার্হস্থ্য বিজ্ঞান', className: 'Class 10', fullMarks: 100, passMarks: 33, writtenMarks: 50, mcqMarks: 25, practicalMarks: 25, isOptional: true },
  // Science Group
  { id: 'sub_10_phy', code: '136', nameEn: 'Physics', nameBn: 'পদার্থবিজ্ঞান', className: 'Class 10', group: 'Science', fullMarks: 100, passMarks: 33, writtenMarks: 50, mcqMarks: 25, practicalMarks: 25 },
  { id: 'sub_10_che', code: '137', nameEn: 'Chemistry', nameBn: 'রসায়ন', className: 'Class 10', group: 'Science', fullMarks: 100, passMarks: 33, writtenMarks: 50, mcqMarks: 25, practicalMarks: 25 },
  { id: 'sub_10_bio', code: '138', nameEn: 'Biology', nameBn: 'জীববিজ্ঞান', className: 'Class 10', group: 'Science', fullMarks: 100, passMarks: 33, writtenMarks: 50, mcqMarks: 25, practicalMarks: 25 },
  { id: 'sub_10_hmt', code: '126', nameEn: 'Higher Mathematics', nameBn: 'উচ্চতর গণিত', className: 'Class 10', group: 'Science', fullMarks: 100, passMarks: 33, writtenMarks: 50, mcqMarks: 25, practicalMarks: 25 },
  // Business Studies / Commerce Group
  { id: 'sub_10_acc', code: '146', nameEn: 'Accounting', nameBn: 'হিসাববিজ্ঞান', className: 'Class 10', group: 'Commerce', fullMarks: 100, passMarks: 33, writtenMarks: 70, mcqMarks: 30 },
  { id: 'sub_10_fin', code: '152', nameEn: 'Finance & Banking', nameBn: 'ফিন্যান্স ও ব্যাংকিং', className: 'Class 10', group: 'Commerce', fullMarks: 100, passMarks: 33, writtenMarks: 70, mcqMarks: 30 },
  { id: 'sub_10_bue', code: '143', nameEn: 'Business Entrepreneurship', nameBn: 'ব্যবসায় উদ্যোগ', className: 'Class 10', group: 'Commerce', fullMarks: 100, passMarks: 33, writtenMarks: 70, mcqMarks: 30 },
  { id: 'sub_10_sci_com', code: '127', nameEn: 'General Science', nameBn: 'সাধারণ বিজ্ঞান', className: 'Class 10', group: 'Commerce', fullMarks: 100, passMarks: 33, writtenMarks: 70, mcqMarks: 30 },
  // Humanities / Arts Group
  { id: 'sub_10_his', code: '153', nameEn: 'History of BD & World Civilization', nameBn: 'বাংলাদেশের ইতিহাস ও বিশ্বসভ্যতা', className: 'Class 10', group: 'Humanities', fullMarks: 100, passMarks: 33, writtenMarks: 70, mcqMarks: 30 },
  { id: 'sub_10_civ', code: '140', nameEn: 'Civics & Citizenship', nameBn: 'পৌরনীতি ও নাগরিকতা', className: 'Class 10', group: 'Humanities', fullMarks: 100, passMarks: 33, writtenMarks: 70, mcqMarks: 30 },
  { id: 'sub_10_geo', code: '110', nameEn: 'Geography & Environment', nameBn: 'ভূগোল ও পরিবেশ', className: 'Class 10', group: 'Humanities', fullMarks: 100, passMarks: 33, writtenMarks: 70, mcqMarks: 30 },
  { id: 'sub_10_eco', code: '141', nameEn: 'Economics', nameBn: 'অর্থনীতি', className: 'Class 10', group: 'Humanities', fullMarks: 100, passMarks: 33, writtenMarks: 70, mcqMarks: 30 },
  { id: 'sub_10_sci_hum', code: '127', nameEn: 'General Science', nameBn: 'সাধারণ বিজ্ঞান', className: 'Class 10', group: 'Humanities', fullMarks: 100, passMarks: 33, writtenMarks: 70, mcqMarks: 30 },
  // Vocational Group
  { id: 'sub_10_tr1', code: '191', nameEn: 'Vocational Trade I (Electrical / IT)', nameBn: 'ট্রেড ১ (ইলেকট্রিক্যাল ও আইটি)', className: 'Class 10', group: 'Vocational', fullMarks: 100, passMarks: 33, writtenMarks: 50, mcqMarks: 25, practicalMarks: 25 },
  { id: 'sub_10_tr2', code: '192', nameEn: 'Vocational Trade II (Computer Tech)', nameBn: 'ট্রেড ২ (কম্পিউটার টেকনোলজি)', className: 'Class 10', group: 'Vocational', fullMarks: 100, passMarks: 33, writtenMarks: 50, mcqMarks: 25, practicalMarks: 25 },
];

export const ALL_DEFAULT_SUBJECTS: Subject[] = [
  ...NCTB_EARLY_CHILDHOOD_SUBJECTS,
  ...NCTB_CLASS_1_TO_10_SUBJECTS,
];

function buildSubjectDedupKeys(sub: Pick<Subject, 'id' | 'className' | 'code' | 'nameEn' | 'group'>): string[] {
  const cls = (sub.className || '').trim().toLowerCase();
  const grp = (sub.group && sub.group !== 'General' ? sub.group : '').trim().toLowerCase();
  const code = (sub.code || '').trim().toLowerCase();
  const nameEn = (sub.nameEn || '').trim().toLowerCase();
  const keys = [`id:${sub.id}`];
  if (cls && code) keys.push(`code:${cls}|${code}|${grp}`);
  if (cls && nameEn) keys.push(`name:${cls}|${nameEn}|${grp}`);
  return keys;
}

/**
 * Merges any missing NCTB Class 1-10 subjects into an existing subject catalog
 * without overwriting or duplicating user-customized subjects or existing IDs.
 */
export function mergeMissingNctbSubjects(existing: Subject[]): {
  merged: Subject[];
  addedCount: number;
} {
  const list = Array.isArray(existing) ? [...existing] : [];
  const seenKeys = new Set<string>();

  for (const s of list) {
    for (const k of buildSubjectDedupKeys(s)) {
      seenKeys.add(k);
    }
  }

  let addedCount = 0;
  for (const nctbSub of NCTB_CLASS_1_TO_10_SUBJECTS) {
    const keys = buildSubjectDedupKeys(nctbSub);
    const alreadyExists = keys.some((k) => seenKeys.has(k));
    if (!alreadyExists) {
      list.push({ ...nctbSub });
      for (const k of keys) {
        seenKeys.add(k);
      }
      addedCount++;
    }
  }

  return { merged: list, addedCount };
}

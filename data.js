// Default palettes, activity presets, and sample EGAT ERS project data

window.SITE_PALETTES = {
  blue: {
    id: 'blue',
    name: 'น้ำเงิน (Blue)',
    solidBg: '#1D4ED8',
    solidText: '#FFFFFF',
    tintBg: '#DBEAFE',
    tintText: '#1E40AF',
    border: '#3B82F6',
    labelBg: '#EFF6FF',
    labelText: '#1E3A8A',
    stripeA: '#DBEAFE',
    stripeB: '#F8FAFC',
    dot: '#2563EB'
  },
  amber: {
    id: 'amber',
    name: 'ส้มอิฐ (Amber)',
    solidBg: '#B45309',
    solidText: '#FFFFFF',
    tintBg: '#FEF3C7',
    tintText: '#92400E',
    border: '#D97706',
    labelBg: '#FFFBEB',
    labelText: '#78350F',
    stripeA: '#FDE68A',
    stripeB: '#FFFBEB',
    dot: '#C2410C'
  },
  teal: {
    id: 'teal',
    name: 'เขียวมิ้นต์เข้ม (Teal)',
    solidBg: '#0F766E',
    solidText: '#FFFFFF',
    tintBg: '#CCFBF1',
    tintText: '#115E59',
    border: '#14B8A6',
    labelBg: '#F0FDFA',
    labelText: '#134E4A',
    stripeA: '#99F6E4',
    stripeB: '#F0FDFA',
    dot: '#0D9488'
  },
  violet: {
    id: 'violet',
    name: 'ม่วง (Violet)',
    solidBg: '#6D28D9',
    solidText: '#FFFFFF',
    tintBg: '#EDE9FE',
    tintText: '#5B21B6',
    border: '#8B5CF6',
    labelBg: '#F5F3FF',
    labelText: '#4C1D95',
    stripeA: '#DDD6FE',
    stripeB: '#F5F3FF',
    dot: '#7C3AED'
  },
  rose: {
    id: 'rose',
    name: 'แดงกุหลาบ (Rose)',
    solidBg: '#BE123C',
    solidText: '#FFFFFF',
    tintBg: '#FFE4E6',
    tintText: '#9F1239',
    border: '#F43F5E',
    labelBg: '#FFF1F2',
    labelText: '#881337',
    stripeA: '#FECDD3',
    stripeB: '#FFF1F2',
    dot: '#E11D48'
  },
  emerald: {
    id: 'emerald',
    name: 'เขียวมรกต (Emerald)',
    solidBg: '#047857',
    solidText: '#FFFFFF',
    tintBg: '#D1FAE5',
    tintText: '#065F46',
    border: '#10B981',
    labelBg: '#ECFDF5',
    labelText: '#064E3B',
    stripeA: '#A7F3D0',
    stripeB: '#ECFDF5',
    dot: '#059669'
  },
  indigo: {
    id: 'indigo',
    name: 'คราม (Indigo)',
    solidBg: '#4338CA',
    solidText: '#FFFFFF',
    tintBg: '#E0E7FF',
    tintText: '#3730A3',
    border: '#6366F1',
    labelBg: '#EEF2FF',
    labelText: '#312E81',
    stripeA: '#C7D2FE',
    stripeB: '#EEF2FF',
    dot: '#4F46E5'
  },
  slate: {
    id: 'slate',
    name: 'เทาเข้ม (Slate)',
    solidBg: '#334155',
    solidText: '#FFFFFF',
    tintBg: '#E2E8F0',
    tintText: '#1E293B',
    border: '#64748B',
    labelBg: '#F8FAFC',
    labelText: '#0F172A',
    stripeA: '#CBD5E1',
    stripeB: '#F8FAFC',
    dot: '#475569'
  }
};

window.ACTIVITY_TYPES = {
  work: {
    id: 'work',
    name: 'ปฏิบัติงานหลัก (สีเข้ม)',
    shortName: 'ปฏิบัติงาน',
    presets: ['ลงตู้ 6 ตู้', 'ลงตู้ + EGAT เซ็นรับ', 'นับ วัน 1', 'นับ วัน 2', 'อบรม', 'ติดตั้ง / ทดสอบ', 'ลงตู้ 6 ตู้\nบินกลับเย็น']
  },
  travel: {
    id: 'travel',
    name: 'เดินทาง (เส้นประ)',
    shortName: 'เดินทาง',
    presets: ['บินไปหน้างาน', 'บินกลับ', 'รถตู้ไปหน้างาน', 'เดินทางไป-กลับ']
  },
  onsite: {
    id: 'onsite',
    name: 'อยู่หน้างาน (สีอ่อน)',
    shortName: 'อยู่หน้างาน',
    presets: ['อยู่หน้างาน', 'เตรียมหน้างาน', 'Standby หน้างาน']
  },
  wait: {
    id: 'wait',
    name: 'รอ / วันหยุด (ลายทแยง)',
    shortName: 'รอ',
    presets: ['รอทีมอบรม', 'รอ\n(EGAT หยุด)', 'รอตรวจรับ']
  },
  base: {
    id: 'base',
    name: 'อยู่ฐาน / พัก (ข้อความ)',
    shortName: 'กทม. / พัก',
    presets: ['กทม.', 'ออฟฟิศ', 'พัก']
  }
};

window.createDefaultProject = function createDefaultProject() {
  return {
    id: 'egat-ers-2026',
    eyebrow: 'JST · EGAT ERS · ส่งมอบอุปกรณ์ 3 แห่ง',
    title: 'แผนจัดคน ลงตู้ · นับอุปกรณ์ · อบรม',
    subtitle: '15–25 ธันวาคม 2026 · ทุกที่ลงตู้และ EGAT เซ็นรับวันที่ 16 · นับอุปกรณ์ละ 2 วัน · 19–20 ธ.ค. เป็นวันหยุด EGAT',
    startDate: '2026-12-15',
    endDate: '2026-12-25',
    holidays: ['2026-12-19', '2026-12-20'],
    baseCity: 'กทม.',
    sites: [
      {
        id: 'kk',
        name: 'ขอนแก่น',
        color: 'blue',
        note: 'คนที่ไปทั้งหมด 9 คน (2 รอบ) · 20 ธ.ค. ทีมนับรอ เพราะ EGAT หยุด'
      },
      {
        id: 'skt',
        name: 'สุโขทัย',
        color: 'amber',
        note: 'คนที่ไปทั้งหมด 8 คน · แบงค์อยู่ยาว 15–22 ธ.ค.'
      },
      {
        id: 'kb',
        name: 'กระบี่',
        color: 'teal',
        note: 'คนที่ไปทั้งหมด 7 คน · อำนาจ ปาย ไป 2 รอบ'
      }
    ],
    people: [
      { id: 'p-shin', name: 'ชิน', role: 'ทีมอบรม', base: 'กทม.' },
      { id: 'p-nu', name: 'นุ', role: 'ทีมอบรม', base: 'กทม.' },
      { id: 'p-ciro', name: 'Ciro', role: 'ทีมอบรม', base: 'กทม.' },
      { id: 'p-art', name: 'อาร์ท', role: 'ทีมลงตู้', base: 'กทม.' },
      { id: 'p-nat', name: 'แนท', role: 'ทีมลงตู้', base: 'กทม.' },
      { id: 'p-s', name: 'เอส', role: 'ทีมนับอุปกรณ์', base: 'กทม.' },
      { id: 'p-ek', name: 'เอก', role: 'ทีมนับอุปกรณ์', base: 'กทม.' },
      { id: 'p-arm', name: 'อาร์ม', role: 'ทีมนับอุปกรณ์', base: 'กทม.' },
      { id: 'p-toto', name: 'โตโต้', role: 'ทีมนับอุปกรณ์', base: 'กทม.' },
      { id: 'p-bank', name: 'แบงค์', role: 'ทีมนับอุปกรณ์', base: 'กทม.' },
      { id: 'p-amnat', name: 'อำนาจ', role: 'ทีมลงตู้ & นับ', base: 'กทม.' },
      { id: 'p-pai', name: 'ปาย', role: 'ทีมลงตู้ & นับ', base: 'กทม.' },
      { id: 'p-lamut', name: 'ละมุด', role: 'ทีมนับอุปกรณ์', base: 'กทม.' },
      { id: 'p-nueng', name: 'หนึ่ง', role: 'ทีมนับอุปกรณ์', base: 'กทม.' }
    ],
    siteOverview: {
      kk: {
        '2026-12-16': { label: 'ลงตู้ + EGAT\nเซ็นรับ', type: 'work' },
        '2026-12-17': { label: 'อบรม', type: 'work' },
        '2026-12-21': { label: 'นับ', type: 'work' },
        '2026-12-22': { label: 'นับ', type: 'work' }
      },
      skt: {
        '2026-12-16': { label: 'ลงตู้ + EGAT\nเซ็นรับ', type: 'work' },
        '2026-12-17': { label: 'นับ', type: 'work' },
        '2026-12-18': { label: 'นับ', type: 'work' },
        '2026-12-21': { label: 'อบรม', type: 'work' }
      },
      kb: {
        '2026-12-16': { label: 'ลงตู้ + EGAT\nเซ็นรับ', type: 'work' },
        '2026-12-21': { label: 'นับ', type: 'work' },
        '2026-12-22': { label: 'นับ', type: 'work' },
        '2026-12-24': { label: 'อบรม', type: 'work' }
      }
    },
    teams: [
      {
        id: 't-train',
        name: 'ทีมอบรม',
        memberIds: ['p-shin', 'p-nu', 'p-ciro'],
        bookings: {
          '2026-12-15': { siteId: 'kk', type: 'travel', mode: 'flight', label: 'บินไป\nขอนแก่น', route: 'กทม. → ขอนแก่น' },
          '2026-12-16': { siteId: 'kk', type: 'onsite', label: 'อยู่หน้างาน' },
          '2026-12-17': { siteId: 'kk', type: 'work', label: 'อบรม', summaryGroup: 'อบรม' },
          '2026-12-18': { siteId: 'kk', type: 'travel', mode: 'flight', label: 'บินกลับ', route: 'ขอนแก่น → กทม.' },
          '2026-12-19': { siteId: null, type: 'base', label: 'กทม.' },
          '2026-12-20': { siteId: 'skt', type: 'travel', mode: 'flight', label: 'บินไป\nสุโขทัย', route: 'กทม. → สุโขทัย' },
          '2026-12-21': { siteId: 'skt', type: 'work', label: 'อบรม', summaryGroup: 'อบรม' },
          '2026-12-22': { siteId: 'skt', type: 'travel', mode: 'flight', label: 'บินกลับ', route: 'สุโขทัย → กทม.' },
          '2026-12-23': { siteId: 'kb', type: 'travel', mode: 'flight', label: 'บินไป\nกระบี่', route: 'กทม. → กระบี่' },
          '2026-12-24': { siteId: 'kb', type: 'work', label: 'อบรม', summaryGroup: 'อบรม' },
          '2026-12-25': { siteId: 'kb', type: 'travel', mode: 'flight', label: 'บินกลับ', route: 'กระบี่ → กทม.' }
        }
      },
      {
        id: 't-kk-unload',
        name: 'ทีมลงตู้ขอนแก่น',
        memberIds: ['p-art', 'p-nat'],
        bookings: {
          '2026-12-15': { siteId: 'kk', type: 'travel', mode: 'flight', label: 'บินไป\nขอนแก่น', route: 'กทม. → ขอนแก่น' },
          '2026-12-16': { siteId: 'kk', type: 'work', label: 'ลงตู้ 6 ตู้', summaryGroup: 'ลงตู้ 6 ตู้ + EGAT เซ็นรับ' },
          '2026-12-17': { siteId: 'kk', type: 'onsite', label: 'อยู่หน้างาน' },
          '2026-12-18': { siteId: 'kk', type: 'travel', mode: 'flight', label: 'บินกลับ', route: 'ขอนแก่น → กทม.' }
        }
      },
      {
        id: 't-count-skt-kk',
        name: 'ทีมนับ สุโขทัย → ขอนแก่น',
        memberIds: ['p-s', 'p-ek', 'p-arm', 'p-toto'],
        bookings: {
          '2026-12-15': { siteId: 'skt', type: 'travel', mode: 'flight', label: 'บินไป\nสุโขทัย', route: 'กทม. → สุโขทัย' },
          '2026-12-16': { siteId: 'skt', type: 'work', label: 'ลงตู้ 6 ตู้', summaryGroup: 'ลงตู้ 6 ตู้ + EGAT เซ็นรับ' },
          '2026-12-17': { siteId: 'skt', type: 'work', label: 'นับ วัน 1', summaryGroup: 'นับอุปกรณ์' },
          '2026-12-18': { siteId: 'skt', type: 'work', label: 'นับ วัน 2', summaryGroup: 'นับอุปกรณ์' },
          '2026-12-19': { siteId: 'kk', type: 'travel', mode: 'van', label: 'รถตู้ไป\nขอนแก่น', route: 'สุโขทัย → ขอนแก่น (รถตู้)' },
          '2026-12-20': { siteId: 'kk', type: 'wait', label: 'รอ\n(EGAT หยุด)' },
          '2026-12-21': { siteId: 'kk', type: 'work', label: 'นับ วัน 1', summaryGroup: 'นับอุปกรณ์' },
          '2026-12-22': { siteId: 'kk', type: 'work', label: 'นับ วัน 2', summaryGroup: 'นับอุปกรณ์' },
          '2026-12-23': { siteId: 'kk', type: 'travel', mode: 'flight', label: 'บินกลับ', route: 'ขอนแก่น → กทม.' }
        }
      },
      {
        id: 't-count-skt-stay',
        name: 'ทีมนับสุโขทัย (อยู่ต่อ)',
        memberIds: ['p-bank'],
        bookings: {
          '2026-12-15': { siteId: 'skt', type: 'travel', mode: 'flight', label: 'บินไป\nสุโขทัย', route: 'กทม. → สุโขทัย' },
          '2026-12-16': { siteId: 'skt', type: 'work', label: 'ลงตู้ 6 ตู้', summaryGroup: 'ลงตู้ 6 ตู้ + EGAT เซ็นรับ' },
          '2026-12-17': { siteId: 'skt', type: 'work', label: 'นับ วัน 1', summaryGroup: 'นับอุปกรณ์' },
          '2026-12-18': { siteId: 'skt', type: 'work', label: 'นับ วัน 2', summaryGroup: 'นับอุปกรณ์' },
          '2026-12-19': { siteId: 'skt', type: 'wait', label: 'รอทีมอบรม' },
          '2026-12-20': { siteId: 'skt', type: 'wait', label: 'รอทีมอบรม' },
          '2026-12-21': { siteId: 'skt', type: 'work', label: 'อบรม', summaryGroup: 'อบรม' },
          '2026-12-22': { siteId: 'skt', type: 'travel', mode: 'flight', label: 'บินกลับ', route: 'สุโขทัย → กทม.' }
        }
      },
      {
        id: 't-kb-2round',
        name: 'ทีมกระบี่ (2 รอบ)',
        memberIds: ['p-amnat', 'p-pai'],
        bookings: {
          '2026-12-15': { siteId: 'kb', type: 'travel', mode: 'flight', label: 'บินไป\nกระบี่', route: 'กทม. → กระบี่' },
          '2026-12-16': {
            siteId: 'kb',
            type: 'work',
            label: 'ลงตู้ 6 ตู้\nบินกลับเย็น',
            summaryGroup: 'ลงตู้ 6 ตู้ + EGAT เซ็นรับ',
            extraTravel: { mode: 'flight', route: 'กระบี่ → กทม. (เย็น)' }
          },
          '2026-12-20': { siteId: 'kb', type: 'travel', mode: 'flight', label: 'บินไป\nกระบี่', route: 'กทม. → กระบี่' },
          '2026-12-21': { siteId: 'kb', type: 'work', label: 'นับ วัน 1', summaryGroup: 'นับอุปกรณ์' },
          '2026-12-22': { siteId: 'kb', type: 'work', label: 'นับ วัน 2', summaryGroup: 'นับอุปกรณ์' },
          '2026-12-23': { siteId: 'kb', type: 'travel', mode: 'flight', label: 'บินกลับ', route: 'กระบี่ → กทม.' }
        }
      },
      {
        id: 't-kb-count',
        name: 'ทีมนับกระบี่',
        memberIds: ['p-lamut', 'p-nueng'],
        bookings: {
          '2026-12-20': { siteId: 'kb', type: 'travel', mode: 'flight', label: 'บินไป\nกระบี่', route: 'กทม. → กระบี่' },
          '2026-12-21': { siteId: 'kb', type: 'work', label: 'นับ วัน 1', summaryGroup: 'นับอุปกรณ์' },
          '2026-12-22': { siteId: 'kb', type: 'work', label: 'นับ วัน 2', summaryGroup: 'นับอุปกรณ์' },
          '2026-12-23': { siteId: 'kb', type: 'travel', mode: 'flight', label: 'บินกลับ', route: 'กระบี่ → กทม.' }
        }
      }
    ]
  };
};

window.createBlankProject = function createBlankProject() {
  const today = new Date();
  const fmt = (d) => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };
  const end = new Date(today);
  end.setDate(end.getDate() + 9); // 10-day clean template window

  const holidays = [];
  const cur = new Date(today);
  while (cur <= end) {
    const dayOfWeek = cur.getDay();
    if (dayOfWeek === 0 || dayOfWeek === 6) {
      holidays.push(fmt(cur));
    }
    cur.setDate(cur.getDate() + 1);
  }

  return {
    id: 'tpl-' + Date.now(),
    eyebrow: 'รหัสโครงการ · ชื่อลูกค้า · ขอบเขตงาน',
    title: 'แผนจัดคนปฏิบัติงานหน้างาน',
    subtitle: 'คลิกที่หัวเรื่องเพื่อแก้ชื่อแผนและช่วงวันที่ · คลิกที่ชื่อทีมเพื่อเพิ่มคน · คลิกที่ช่องตารางเพื่อ Booking',
    startDate: fmt(today),
    endDate: fmt(end),
    holidays,
    baseCity: 'กทม.',
    sites: [
      { id: 'site-1', name: 'สถานที่ 1', color: 'blue', note: '' },
      { id: 'site-2', name: 'สถานที่ 2', color: 'amber', note: '' }
    ],
    people: [],
    siteOverview: {},
    teams: [
      {
        id: 'team-1',
        name: 'ทีมที่ 1',
        memberIds: [],
        bookings: {}
      }
    ]
  };
};

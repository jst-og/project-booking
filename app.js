(function () {
  'use strict';

  const STORAGE_KEY = 'jst_people_booking_v2';
  const CLOUD_CFG_KEY = 'jst_people_booking_cloud_cfg';
  const AUTHOR_KEY = 'jst_people_booking_author';
  const APP_VERSION = 'v0.0.0';
  const DEMO_START_DATE = '2026-12-10';
  const DEMO_DURATION_DAYS = 30;
  const THAI_WEEKDAYS = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'];
  const THAI_MONTHS = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];

  const ICONS = {
    flight: `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z"/></svg>`,
    van: `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M5 17H3a1 1 0 0 1-1-1V9a2 2 0 0 1 2-2h11l4 4v5a1 1 0 0 1-1 1h-2"/><circle cx="7.5" cy="17.5" r="2.5"/><circle cx="16.5" cy="17.5" r="2.5"/><path d="M10 17h4"/></svg>`
  };

  let appState = loadState();
  let viewMode = 'team'; // 'team' | 'person'
  let filterSiteId = null;
  let brushActive = false;
  let isPainting = false;
  let editingCellContext = null; // { kind: 'team'|'site', rowId, date }
  let editingTeamId = null;

  // Cloud Sync State
  let supabaseClient = null;
  let cloudChannel = null;
  let cloudConnected = false;
  let cloudErrorMsg = '';
  let syncNotice = null; // { kind: 'info'|'warn', html: string }
  let lastSelfPublishAt = 0;
  let lastSelfPublishId = null;
  let forceOverwriteNextPublish = false;

  // ==================== State Management ====================
  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.projects) && parsed.projects.length > 0) {
          return parsed;
        }
      }
    } catch (e) {
      console.warn('Could not read saved booking state:', e);
    }
    const blank = window.createBlankProject();
    return { activeProjectId: blank.id, projects: [blank] };
  }

  function saveState(markDirty = true) {
    if (markDirty) {
      const proj = getProject();
      if (proj) proj._dirty = true;
    }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(appState));
    } catch (e) {
      console.warn('Could not save state:', e);
    }
  }

  function getProject() {
    return appState.projects.find((p) => p.id === appState.activeProjectId) || appState.projects[0];
  }

  // ==================== Helpers ====================
  function escapeHtml(str) {
    if (str == null) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function parseISODate(str) {
    const [y, m, d] = str.split('-').map(Number);
    return new Date(y, m - 1, d);
  }

  function formatISODate(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function getDateList(startStr, endStr) {
    const start = parseISODate(startStr);
    const end = parseISODate(endStr);
    const list = [];
    if (isNaN(start.getTime()) || isNaN(end.getTime()) || start > end) return list;
    const cur = new Date(start);
    let safety = 0;
    while (cur <= end && safety < 45) {
      list.push(formatISODate(cur));
      cur.setDate(cur.getDate() + 1);
      safety++;
    }
    return list;
  }

  function formatThaiShortDate(dateStr) {
    const d = parseISODate(dateStr);
    return `${d.getDate()} ${THAI_MONTHS[d.getMonth()]}`;
  }

  function formatThaiRange(dateList) {
    if (!dateList.length) return '';
    if (dateList.length === 1) return formatThaiShortDate(dateList[0]);
    const first = parseISODate(dateList[0]);
    const last = parseISODate(dateList[dateList.length - 1]);
    if (first.getMonth() === last.getMonth()) {
      return `${first.getDate()}–${last.getDate()} ${THAI_MONTHS[first.getMonth()]}`;
    }
    return `${formatThaiShortDate(dateList[0])}–${formatThaiShortDate(dateList[dateList.length - 1])}`;
  }

  function getSitePalette(siteId, project) {
    const site = project.sites.find((s) => s.id === siteId);
    const key = site ? site.color : 'slate';
    return window.SITE_PALETTES[key] || window.SITE_PALETTES.slate;
  }

  function getPersonById(id, project) {
    return project.people.find((p) => p.id === id);
  }

  function getSiteById(id, project) {
    return project.sites.find((s) => s.id === id);
  }

  // ==================== Conflict Detection ====================
  function computeConflicts(project, dates) {
    const byTeamDate = new Map();
    const byPersonDate = new Map();
    const summaryList = [];

    dates.forEach((date) => {
      const personBookings = new Map();
      project.teams.forEach((team) => {
        const booking = team.bookings && team.bookings[date];
        if (!booking || booking.type === 'base') return;
        (team.memberIds || []).forEach((pid) => {
          if (!personBookings.has(pid)) personBookings.set(pid, []);
          personBookings.get(pid).push({ teamId: team.id, teamName: team.name, label: booking.label });
        });
      });

      personBookings.forEach((entries, pid) => {
        if (entries.length > 1) {
          const person = getPersonById(pid, project);
          const pName = person ? person.name : pid;
          const msg = `${pName} ถูกจองซ้ำ ${entries.length} ทีม (${entries.map((e) => e.teamName).join(', ')})`;
          summaryList.push({ date, personName: pName, message: msg });
          byPersonDate.set(`${pid}|${date}`, msg);
          entries.forEach((e) => {
            const key = `${e.teamId}|${date}`;
            if (!byTeamDate.has(key)) byTeamDate.set(key, []);
            byTeamDate.get(key).push(msg);
          });
        }
      });
    });

    return { byTeamDate, byPersonDate, summaryList };
  }

  // ==================== Cell Style Builder ====================
  function applyCellStyle(el, cellData, project) {
    const type = cellData.type || 'work';
    const palette = cellData.siteId ? getSitePalette(cellData.siteId, project) : window.SITE_PALETTES.slate;

    if (type === 'base') {
      el.classList.add('cell-base');
      el.innerHTML = `<span class="cell-text">${escapeHtml(cellData.label || project.baseCity || 'กทม.')}</span>`;
      return;
    }

    if (type === 'work') {
      el.style.background = palette.solidBg;
      el.style.color = palette.solidText;
      el.innerHTML = `<span class="cell-text">${escapeHtml(cellData.label)}</span>`;
      return;
    }

    if (type === 'onsite') {
      el.style.background = palette.tintBg;
      el.style.color = palette.tintText;
      el.innerHTML = `<span class="cell-text">${escapeHtml(cellData.label)}</span>`;
      return;
    }

    if (type === 'wait') {
      el.style.background = `repeating-linear-gradient(-45deg, ${palette.stripeA}, ${palette.stripeA} 7px, ${palette.stripeB} 7px, ${palette.stripeB} 14px)`;
      el.style.color = palette.tintText;
      el.style.border = `1px solid ${palette.tintBg}`;
      el.innerHTML = `<span class="cell-text">${escapeHtml(cellData.label)}</span>`;
      return;
    }

    if (type === 'travel') {
      el.classList.add('cell-travel');
      el.style.background = palette.labelBg;
      el.style.color = palette.labelText;
      el.style.border = `1.5px dashed ${palette.border}`;
      const mode = cellData.mode || 'flight';
      const iconHtml = mode !== 'none' && ICONS[mode] ? `<span class="cell-travel-icon">${ICONS[mode]}</span>` : '';
      el.innerHTML = `${iconHtml}<span class="cell-text">${escapeHtml(cellData.label)}</span>`;
    }
  }

  // ==================== Analytics & Summaries ====================
  function computeAnalytics(project, dates) {
    // 1. Travel Manifest
    const legMap = new Map();
    let totalFlightPersonTrips = 0;
    let totalVanTrips = 0;
    let totalVanPeople = 0;

    function addTravelLeg(date, mode, route, memberIds) {
      if (!memberIds || !memberIds.length) return;
      const cleanRoute = (route || 'เดินทาง').trim();
      const cleanMode = mode === 'van' ? 'van' : 'flight';
      const key = `${date}||${cleanMode}||${cleanRoute}`;
      if (!legMap.has(key)) {
        legMap.set(key, { date, mode: cleanMode, route: cleanRoute, memberIds: [] });
      }
      const leg = legMap.get(key);
      memberIds.forEach((id) => {
        if (!leg.memberIds.includes(id)) leg.memberIds.push(id);
      });
    }

    dates.forEach((date) => {
      project.teams.forEach((team) => {
        const b = team.bookings && team.bookings[date];
        if (!b) return;
        if (b.type === 'travel') {
          const site = getSiteById(b.siteId, project);
          const fallbackRoute = site ? `${project.baseCity || 'กทม.'} ↔ ${site.name}` : 'เดินทาง';
          addTravelLeg(date, b.mode || 'flight', b.route || fallbackRoute, team.memberIds);
        }
        if (b.extraTravel && b.extraTravel.route) {
          addTravelLeg(date, b.extraTravel.mode || 'flight', b.extraTravel.route, team.memberIds);
        }
      });
    });

    const manifestRows = Array.from(legMap.values());
    manifestRows.forEach((leg) => {
      if (leg.mode === 'van') {
        totalVanTrips += 1;
        totalVanPeople += leg.memberIds.length;
      } else {
        totalFlightPersonTrips += leg.memberIds.length;
      }
    });

    // 2. Site Activity Summaries & Unique People per Site
    const siteSummaries = project.sites.map((site) => {
      const uniquePeople = new Set();
      // Collect work events per day for this site
      const dailyBuckets = new Map(); // date -> Map<groupName, Set<personId>>

      dates.forEach((date) => {
        project.teams.forEach((team) => {
          const b = team.bookings && team.bookings[date];
          if (!b || b.siteId !== site.id) return;
          if (b.type !== 'base') {
            (team.memberIds || []).forEach((pid) => uniquePeople.add(pid));
          }
          if (b.type === 'work') {
            const groupName = (b.summaryGroup || b.label.split('\n')[0] || 'ปฏิบัติงาน').trim();
            if (!dailyBuckets.has(date)) dailyBuckets.set(date, new Map());
            const gMap = dailyBuckets.get(date);
            if (!gMap.has(groupName)) gMap.set(groupName, new Set());
            (team.memberIds || []).forEach((pid) => gMap.get(groupName).add(pid));
          }
        });

        // Also check siteOverview work items if no team work item exists on that date for that site
        const ov = project.siteOverview && project.siteOverview[site.id] && project.siteOverview[site.id][date];
        if (ov && ov.type === 'work') {
          const hasTeamWork = dailyBuckets.has(date);
          if (!hasTeamWork) {
            const gName = ov.label.replace(/\n/g, ' ').trim();
            if (!dailyBuckets.has(date)) dailyBuckets.set(date, new Map());
            dailyBuckets.get(date).set(gName, new Set());
          }
        }
      });

      // Flatten dailyBuckets into items and merge consecutive identical (groupName + members)
      const rawEvents = [];
      dates.forEach((date) => {
        const gMap = dailyBuckets.get(date);
        if (!gMap) return;
        gMap.forEach((pidSet, groupName) => {
          const members = Array.from(pidSet);
          rawEvents.push({
            date,
            groupName,
            memberKey: members.join(','),
            members
          });
        });
      });

      const mergedLines = [];
      rawEvents.forEach((ev) => {
        const prev = mergedLines[mergedLines.length - 1];
        if (prev && prev.groupName === ev.groupName && prev.memberKey === ev.memberKey) {
          const prevIdx = dates.indexOf(prev.dates[prev.dates.length - 1]);
          const curIdx = dates.indexOf(ev.date);
          if (curIdx === prevIdx + 1) {
            prev.dates.push(ev.date);
            return;
          }
        }
        mergedLines.push({
          dates: [ev.date],
          groupName: ev.groupName,
          memberKey: ev.memberKey,
          members: ev.members
        });
      });

      return {
        site,
        uniqueCount: uniquePeople.size,
        lines: mergedLines
      };
    });

    // 3. Total Active Man-Days & Active Staff
    let totalManDays = 0;
    const activePeople = new Set();
    dates.forEach((date) => {
      project.teams.forEach((team) => {
        const b = team.bookings && team.bookings[date];
        if (!b || b.type === 'base') return;
        (team.memberIds || []).forEach((pid) => {
          activePeople.add(pid);
          totalManDays += 1;
        });
      });
    });

    return {
      manifestRows,
      totalFlightPersonTrips,
      totalVanTrips,
      totalVanPeople,
      siteSummaries,
      totalManDays,
      activePeopleCount: activePeople.size
    };
  }

  // ==================== Main Render ====================
  function render() {
    const project = getProject();
    const dates = getDateList(project.startDate, project.endDate);
    const conflicts = computeConflicts(project, dates);
    const analytics = computeAnalytics(project, dates);

    renderProjectSelector();
    renderHeader(project, analytics);
    renderCloudStatus(project);
    renderSyncBanner();
    renderConflictBanner(conflicts);
    renderBrushSelects(project);
    renderTimeline(project, dates, conflicts);
    renderSummaries(project, analytics);
  }

  // ==================== Cloud Sync (Supabase + Draft/Publish) ====================
  function getCloudConfig() {
    try {
      const raw = localStorage.getItem(CLOUD_CFG_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.url && parsed.anonKey) {
          return { url: parsed.url.trim(), anonKey: parsed.anonKey.trim(), source: 'local' };
        }
      }
    } catch (e) {
      console.warn('Could not read cloud config:', e);
    }
    const cfg = window.SUPABASE_CONFIG || {};
    if (cfg.url && cfg.anonKey) {
      return { url: String(cfg.url).trim(), anonKey: String(cfg.anonKey).trim(), source: 'file' };
    }
    return null;
  }

  function stripInternalFields(project) {
    const clean = JSON.parse(JSON.stringify(project));
    delete clean._dirty;
    delete clean._cloudVersion;
    delete clean._updatedBy;
    delete clean._updateNote;
    delete clean._updatedAt;
    delete clean._remoteLatest;
    return clean;
  }

  function formatRelativeThaiTime(iso) {
    if (!iso) return '';
    try {
      const d = new Date(iso);
      return d.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }) + ' น.';
    } catch (e) {
      return '';
    }
  }

  function renderCloudStatus(project) {
    const dot = document.getElementById('cloudDot');
    const textEl = document.getElementById('cloudStatusText');
    const pubBtn = document.getElementById('btnPublishCloud');
    if (!dot || !textEl || !pubBtn) return;

    dot.className = 'cloud-dot';

    if (!supabaseClient) {
      textEl.textContent = 'เชื่อม Cloud';
      pubBtn.hidden = true;
      return;
    }

    if (cloudErrorMsg) {
      dot.classList.add('error');
      textEl.textContent = 'Cloud ขัดข้อง';
      pubBtn.hidden = false;
      return;
    }

    const isDirty = !!(project && (project._dirty || !project._cloudVersion));
    if (isDirty) {
      dot.classList.add('draft');
      textEl.textContent = project && project._cloudVersion ? `Draft (จาก v${project._cloudVersion})` : 'Draft (ยังไม่ส่งขึ้นทีม)';
      pubBtn.hidden = false;
    } else {
      dot.classList.add('synced');
      const vText = project && project._cloudVersion ? `v${project._cloudVersion}` : 'ซิงก์แล้ว';
      textEl.textContent = `ซิงก์ทีม (${vText})`;
      pubBtn.hidden = true;
    }
  }

  function renderSyncBanner() {
    const banner = document.getElementById('syncBanner');
    if (!banner) return;
    if (!syncNotice) {
      banner.hidden = true;
      banner.innerHTML = '';
      return;
    }
    banner.hidden = false;
    banner.className = `sync-banner no-print ${syncNotice.kind === 'warn' ? 'is-warning' : ''}`;
    banner.innerHTML = `
      <div>${syncNotice.html}</div>
      <div style="display:flex;gap:8px;align-items:center;">
        ${syncNotice.actionHtml || ''}
        <button type="button" class="btn btn-ghost btn-xs" id="btnDismissSyncBanner">✕</button>
      </div>`;
    const dismissBtn = document.getElementById('btnDismissSyncBanner');
    if (dismissBtn) {
      dismissBtn.addEventListener('click', () => {
        syncNotice = null;
        renderSyncBanner();
      });
    }
    const applyRemoteBtn = document.getElementById('btnApplyRemoteProject');
    if (applyRemoteBtn) {
      applyRemoteBtn.addEventListener('click', () => {
        const cur = getProject();
        if (cur && cur._remoteLatest) {
          if (!confirm('การโหลดของใหม่จะแทนที่ Draft ที่คุณแก้ค้างอยู่ ยืนยันหรือไม่?')) return;
          const latest = cur._remoteLatest;
          const idx = appState.projects.findIndex((p) => p.id === cur.id);
          if (idx >= 0) {
            appState.projects[idx] = {
              ...latest.data,
              id: cur.id,
              _cloudVersion: latest.version,
              _updatedBy: latest.updated_by,
              _updateNote: latest.update_note,
              _updatedAt: latest.updated_at,
              _dirty: false
            };
          }
          syncNotice = null;
          saveState(false);
          render();
        }
      });
    }
  }

  async function initCloudClient(autoPull = true) {
    if (cloudChannel && supabaseClient) {
      try {
        await supabaseClient.removeChannel(cloudChannel);
      } catch (e) {}
      cloudChannel = null;
    }

    const cfg = getCloudConfig();
    if (!cfg || !window.supabase || !window.supabase.createClient) {
      supabaseClient = null;
      cloudConnected = false;
      renderCloudStatus(getProject());
      return false;
    }

    try {
      supabaseClient = window.supabase.createClient(cfg.url, cfg.anonKey);
      cloudConnected = true;
      cloudErrorMsg = '';
      if (autoPull) {
        await pullFromCloud({ silent: true });
      }
      subscribeRealtime();
      render();
      return true;
    } catch (e) {
      console.error('Supabase init error:', e);
      cloudErrorMsg = e.message || 'ไม่สามารถเชื่อมต่อ Supabase ได้';
      supabaseClient = null;
      cloudConnected = false;
      render();
      return false;
    }
  }

  async function pullFromCloud({ silent = false } = {}) {
    if (!supabaseClient) return { ok: false, error: 'ยังไม่ได้เชื่อมต่อ Cloud' };
    try {
      const { data: rows, error } = await supabaseClient
        .from('booking_projects')
        .select('*')
        .eq('deleted', false)
        .order('updated_at', { ascending: false });

      if (error) throw error;

      const remoteList = rows || [];
      const localMap = new Map(appState.projects.map((p) => [p.id, p]));
      const nextProjects = [];

      remoteList.forEach((row) => {
        const existingLocal = localMap.get(row.id);
        if (existingLocal && existingLocal._dirty) {
          // Keep user's active local draft intact, attach remote latest metadata
          if (!existingLocal._cloudVersion || row.version > existingLocal._cloudVersion) {
            existingLocal._remoteLatest = row;
            if (existingLocal.id === appState.activeProjectId) {
              syncNotice = {
                kind: 'warn',
                html: `🔔 มีอัปเดตใหม่จากทีม (<strong>v${row.version}</strong> โดย <strong>${escapeHtml(row.updated_by || 'ทีมงาน')}</strong>) แต่คุณมี Draft ที่ยังไม่ได้บันทึกค้างอยู่`,
                actionHtml: `<button type="button" class="btn btn-outline btn-xs" id="btnApplyRemoteProject">โหลดของทีมล่าสุด</button>`
              };
            }
          }
          nextProjects.push(existingLocal);
        } else {
          nextProjects.push({
            ...row.data,
            id: row.id,
            _cloudVersion: row.version,
            _updatedBy: row.updated_by,
            _updateNote: row.update_note,
            _updatedAt: row.updated_at,
            _dirty: false
          });
        }
      });

      // Keep local-only unpublished projects (never sent to cloud yet)
      appState.projects.forEach((p) => {
        if (!p._cloudVersion && !nextProjects.some((np) => np.id === p.id)) {
          nextProjects.push(p);
        }
      });

      if (nextProjects.length === 0) {
        nextProjects.push(window.createBlankProject());
      }

      appState.projects = nextProjects;
      if (!appState.projects.some((p) => p.id === appState.activeProjectId)) {
        appState.activeProjectId = appState.projects[0].id;
      }

      cloudErrorMsg = '';
      saveState(false);
      render();
      if (!silent) {
        syncNotice = {
          kind: 'info',
          html: `☁️ ดึงข้อมูลล่าสุดจากทีมเรียบร้อย (${remoteList.length} แผนงาน)`
        };
        renderSyncBanner();
      }
      return { ok: true, count: remoteList.length };
    } catch (e) {
      console.error('Pull cloud failed:', e);
      cloudErrorMsg = e.message || 'ดึงข้อมูลไม่สำเร็จ';
      renderCloudStatus(getProject());
      return { ok: false, error: cloudErrorMsg };
    }
  }

  function subscribeRealtime() {
    if (!supabaseClient) return;
    cloudChannel = supabaseClient
      .channel('booking_projects_realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'booking_projects' },
        async (payload) => {
          const row = payload.new || payload.old;
          if (!row) return;
          const isRecentSelf = row.id === lastSelfPublishId && Date.now() - lastSelfPublishAt < 3500;
          if (isRecentSelf) return;

          await pullFromCloud({ silent: true });
          if (payload.new && !payload.new.deleted) {
            const by = escapeHtml(payload.new.updated_by || 'ทีมงาน');
            const note = payload.new.update_note ? ` — "${escapeHtml(payload.new.update_note)}"` : '';
            const time = formatRelativeThaiTime(payload.new.updated_at);
            const cur = getProject();
            if (!(cur && cur.id === payload.new.id && cur._dirty)) {
              syncNotice = {
                kind: 'info',
                html: `🔔 <strong>อัปเดตตารางล่าสุดแล้ว</strong> โดย <strong>${by}</strong>${note} (${time})`
              };
              renderSyncBanner();
            }
          }
        }
      )
      .subscribe();
  }

  async function openPublishModal() {
    if (!supabaseClient) {
      openCloudModal();
      return;
    }
    const project = getProject();
    forceOverwriteNextPublish = false;
    document.getElementById('publishConflictWarning').hidden = true;
    document.getElementById('btnConfirmPublish').textContent = '✓ ยืนยันบันทึกอัปเดตให้ทีม';
    document.getElementById('publishAuthorInput').value = localStorage.getItem(AUTHOR_KEY) || '';
    document.getElementById('publishNoteInput').value = '';

    const nextVer = (project._cloudVersion || 0) + 1;
    const lastMeta = project._cloudVersion
      ? `เวอร์ชันปัจจุบันบนทีม: <strong>v${project._cloudVersion}</strong> (อัปเดตโดย ${escapeHtml(project._updatedBy || '-')} เวลา ${formatRelativeThaiTime(project._updatedAt)})`
      : 'แผนนี้ยังไม่เคยเผยแพร่ขึ้นระบบกลาง (กำลังจะสร้างเป็น <strong>v1</strong>)';

    document.getElementById('publishInfoBox').innerHTML = `
      <div>แผนงาน: <strong>${escapeHtml(project.title)}</strong></div>
      <div>${lastMeta}</div>
      <div>หลังยืนยัน ระบบจะอัปเดตเป็น <strong>v${nextVer}</strong> ให้ทุกคนในทีมเห็นตรงกันทันที</div>
    `;
    document.getElementById('publishModal').hidden = false;
  }

  async function publishCurrentProject(authorName, updateNote) {
    if (!supabaseClient) return;
    const project = getProject();
    const btn = document.getElementById('btnConfirmPublish');
    btn.disabled = true;
    btn.textContent = 'กำลังบันทึก...';

    try {
      const { data: remote, error: checkErr } = await supabaseClient
        .from('booking_projects')
        .select('id, version, updated_by, updated_at, deleted')
        .eq('id', project.id)
        .maybeSingle();

      if (checkErr) throw checkErr;

      if (
        remote &&
        !remote.deleted &&
        !forceOverwriteNextPublish &&
        project._cloudVersion &&
        remote.version > project._cloudVersion
      ) {
        const warnBox = document.getElementById('publishConflictWarning');
        warnBox.hidden = false;
        warnBox.innerHTML = `
          <strong>⚠️ มีคนบันทึกตารางนี้ไปก่อนหน้าคุณ!</strong><br/>
          คุณเริ่มแก้จาก <strong>v${project._cloudVersion}</strong> แต่บนระบบมี <strong>v${remote.version}</strong> โดย <strong>${escapeHtml(remote.updated_by || 'ทีมงาน')}</strong> (${formatRelativeThaiTime(remote.updated_at)}) แล้ว<br/>
          หากกด "ยืนยันเขียนทับเวอร์ชันล่าสุด" ข้อมูลของคุณจะทับของเดิมทันที หรือกดยกเลิกแล้วไปกด "ดึงข้อมูลล่าสุด" ในเมนู Cloud ก่อน
        `;
        forceOverwriteNextPublish = true;
        btn.disabled = false;
        btn.textContent = 'ยืนยันเขียนทับเวอร์ชันล่าสุด';
        return;
      }

      const nextVersion = remote ? Number(remote.version) + 1 : 1;
      const nowIso = new Date().toISOString();
      const cleanData = stripInternalFields(project);

      lastSelfPublishId = project.id;
      lastSelfPublishAt = Date.now();

      const { error: upsertErr } = await supabaseClient
        .from('booking_projects')
        .upsert({
          id: project.id,
          title: project.title,
          data: cleanData,
          version: nextVersion,
          updated_by: authorName,
          update_note: updateNote,
          updated_at: nowIso,
          deleted: false
        });

      if (upsertErr) throw upsertErr;

      localStorage.setItem(AUTHOR_KEY, authorName);
      project._cloudVersion = nextVersion;
      project._updatedBy = authorName;
      project._updateNote = updateNote;
      project._updatedAt = nowIso;
      project._dirty = false;
      delete project._remoteLatest;

      cloudErrorMsg = '';
      saveState(false);
      document.getElementById('publishModal').hidden = true;
      syncNotice = {
        kind: 'info',
        html: `✅ <strong>บันทึกอัปเดตให้ทีมเรียบร้อย (v${nextVersion})</strong> โดย <strong>${escapeHtml(authorName)}</strong> · ทุกคนที่เปิดเว็บจะเห็นตารางล่าสุดนี้ครับ`
      };
      render();
    } catch (e) {
      console.error('Publish error:', e);
      alert('บันทึกขึ้นระบบกลางไม่สำเร็จ: ' + (e.message || e));
    } finally {
      btn.disabled = false;
      if (!forceOverwriteNextPublish) {
        btn.textContent = '✓ ยืนยันบันทึกอัปเดตให้ทีม';
      }
    }
  }

  function openCloudModal() {
    const cfg = getCloudConfig();
    document.getElementById('cloudUrlInput').value = cfg ? cfg.url : '';
    document.getElementById('cloudKeyInput').value = cfg ? cfg.anonKey : '';
    const msgEl = document.getElementById('cloudTestMessage');
    if (supabaseClient && !cloudErrorMsg) {
      msgEl.hidden = false;
      msgEl.className = 'cloud-test-msg ok';
      msgEl.textContent = `✓ เชื่อมต่อ Supabase Realtime แล้ว (${cfg && cfg.source === 'file' ? 'จากไฟล์ supabase-config.js' : 'จากเครื่องนี้'})`;
    } else if (cloudErrorMsg) {
      msgEl.hidden = false;
      msgEl.className = 'cloud-test-msg err';
      msgEl.textContent = `✕ ${cloudErrorMsg}`;
    } else {
      msgEl.hidden = true;
    }
    document.getElementById('cloudModal').hidden = false;
  }

  function renderProjectSelector() {
    const sel = document.getElementById('projectSelect');
    sel.innerHTML = appState.projects
      .map((p, idx) => {
        const label = appState.projects.length > 1
          ? `${idx + 1}. ${p.title}`
          : p.title;
        return `<option value="${escapeHtml(p.id)}" ${p.id === appState.activeProjectId ? 'selected' : ''}>${escapeHtml(label)}</option>`;
      })
      .join('');
  }

  function renderHeader(project, analytics) {
    document.getElementById('boardEyebrow').textContent = project.eyebrow || '';
    document.getElementById('boardTitle').textContent = project.title || '';
    document.getElementById('boardSubtitle').textContent = project.subtitle || '';

    const pillsEl = document.getElementById('headerSitePills');
    pillsEl.innerHTML = project.sites
      .map((site) => {
        const pal = getSitePalette(site.id, project);
        const dimmed = filterSiteId && filterSiteId !== site.id ? 'dimmed' : '';
        return `
          <div class="site-pill-item ${dimmed}" data-filter-site="${escapeHtml(site.id)}" title="คลิกเพื่อกรองเฉพาะ ${escapeHtml(site.name)}">
            <span class="site-dot" style="background:${pal.dot}"></span>
            <span>${escapeHtml(site.name)}</span>
          </div>`;
      })
      .join('');

    const kpiEl = document.getElementById('kpiMiniRow');
    kpiEl.innerHTML = `
      <span class="kpi-chip">บุคลากรที่ใช้งาน: <strong>${analytics.activePeopleCount}/${project.people.length} คน</strong></span>
      <span class="kpi-chip">Man-Days: <strong>${analytics.totalManDays} วัน</strong></span>
      <span class="kpi-chip">เครื่องบิน: <strong>${analytics.totalFlightPersonTrips} คน-เที่ยว</strong></span>
    `;
  }

  function renderConflictBanner(conflicts) {
    const banner = document.getElementById('conflictBanner');
    if (conflicts.summaryList.length === 0) {
      banner.hidden = true;
      banner.innerHTML = '';
      return;
    }
    banner.hidden = false;
    const firstFew = conflicts.summaryList
      .slice(0, 3)
      .map((c) => `${formatThaiShortDate(c.date)}: ${c.message}`)
      .join(' · ');
    const extra = conflicts.summaryList.length > 3 ? ` (และอีก ${conflicts.summaryList.length - 3} รายการ)` : '';
    banner.innerHTML = `<strong>⚠️ พบการจองคนซ้ำซ้อน (${conflicts.summaryList.length} จุด):</strong> <span>${escapeHtml(firstFew + extra)}</span>`;
  }

  function renderBrushSelects(project) {
    const siteSel = document.getElementById('brushSite');
    const prev = siteSel.value;
    siteSel.innerHTML = project.sites
      .map((s) => `<option value="${escapeHtml(s.id)}">${escapeHtml(s.name)}</option>`)
      .join('');
    if (prev && project.sites.some((s) => s.id === prev)) {
      siteSel.value = prev;
    }
  }

  function renderTimeline(project, dates, conflicts) {
    const grid = document.getElementById('timelineGrid');
    const leftColWidth = '188px';
    grid.style.gridTemplateColumns = `${leftColWidth} repeat(${dates.length}, minmax(58px, 1fr))`;
    grid.innerHTML = '';

    // 1. Date Header Row
    const corner = document.createElement('div');
    corner.className = 'grid-corner-spacer';
    grid.appendChild(corner);

    const holidaySet = new Set(project.holidays || []);
    dates.forEach((dateStr) => {
      const d = parseISODate(dateStr);
      const isHol = holidaySet.has(dateStr);
      const pill = document.createElement('div');
      pill.className = `date-header-pill ${isHol ? 'is-holiday' : ''}`;
      pill.title = isHol ? 'วันหยุดหน้างาน (คลิกเพื่อยกเลิก)' : 'คลิกเพื่อกำหนดเป็นวันหยุด';
      pill.innerHTML = `
        <span class="date-weekday">${THAI_WEEKDAYS[d.getDay()]}</span>
        <span class="date-daynum">${d.getDate()}</span>
      `;
      pill.addEventListener('click', () => {
        toggleHoliday(dateStr);
      });
      grid.appendChild(pill);
    });

    // 2. Section 1: ภาพรวมแต่ละสถานที่
    const sec1 = document.createElement('div');
    sec1.className = 'section-label-row';
    sec1.innerHTML = `<span>ภาพรวมแต่ละสถานที่</span>`;
    grid.appendChild(sec1);

    project.sites.forEach((site) => {
      const pal = getSitePalette(site.id, project);
      const leftCard = document.createElement('div');
      leftCard.className = 'site-row-label';
      leftCard.style.background = pal.labelBg;
      leftCard.style.color = pal.labelText;
      leftCard.innerHTML = `
        <div class="site-row-title">
          <span class="site-dot" style="background:${pal.dot}"></span>
          <span>${escapeHtml(site.name)}</span>
        </div>
      `;
      grid.appendChild(leftCard);

      const siteRowMap = (project.siteOverview && project.siteOverview[site.id]) || {};
      dates.forEach((dateStr) => {
        const cell = document.createElement('div');
        cell.className = 'grid-cell';
        if (filterSiteId && filterSiteId !== site.id) cell.classList.add('dimmed');

        const data = siteRowMap[dateStr];
        if (data) {
          applyCellStyle(cell, { ...data, siteId: site.id }, project);
        } else {
          cell.classList.add('cell-empty');
          if (holidaySet.has(dateStr)) cell.classList.add('is-holiday');
        }

        cell.addEventListener('click', () => {
          if (brushActive) {
            paintCell('site', site.id, dateStr, site.id);
          } else {
            openCellModal('site', site.id, dateStr);
          }
        });
        cell.addEventListener('contextmenu', (e) => {
          e.preventDefault();
          clearCell('site', site.id, dateStr);
        });
        grid.appendChild(cell);
      });
    });

    // 3. Section 2: การจัดคน (Team View OR Individual View)
    const sec2 = document.createElement('div');
    sec2.className = 'section-label-row';
    sec2.innerHTML = `<span>${viewMode === 'team' ? 'การจัดคน (คลิกชื่อทีมเพื่อจัดคน · คลิกช่องเพื่อ Booking)' : 'ตารางรายบุคคล (สรุปภารกิจรายคนต่อวัน)'}</span>`;
    grid.appendChild(sec2);

    if (viewMode === 'team') {
      project.teams.forEach((team) => {
        const memberNames = (team.memberIds || [])
          .map((id) => getPersonById(id, project))
          .filter(Boolean)
          .map((p) => p.name);

        const teamHasConflict = dates.some((d) => conflicts.byTeamDate.has(`${team.id}|${d}`));

        const leftCard = document.createElement('div');
        leftCard.className = `team-row-label ${teamHasConflict ? 'has-conflict' : ''}`;
        leftCard.title = 'คลิกเพื่อแก้ไขชื่อทีมและเลือกคนเข้าทีม';
        leftCard.innerHTML = `
          <div class="team-meta-line">
            <span>${escapeHtml(team.name)} · ${memberNames.length} คน</span>
            ${teamHasConflict ? '<span class="conflict-pill">ซ้ำซ้อน</span>' : ''}
          </div>
          <div class="team-members-line">${memberNames.length ? escapeHtml(memberNames.join(' · ')) : '<span style="color:#94A3B8;font-weight:500;">ยังไม่ได้เลือกคน</span>'}</div>
        `;
        leftCard.addEventListener('click', () => openTeamModal(team.id));
        grid.appendChild(leftCard);

        dates.forEach((dateStr) => {
          const cell = document.createElement('div');
          cell.className = 'grid-cell';
          const booking = team.bookings && team.bookings[dateStr];
          const conflictMsgs = conflicts.byTeamDate.get(`${team.id}|${dateStr}`);

          if (booking) {
            if (filterSiteId && booking.siteId && filterSiteId !== booking.siteId) {
              cell.classList.add('dimmed');
            }
            applyCellStyle(cell, booking, project);
          } else {
            cell.classList.add('cell-empty');
            if (holidaySet.has(dateStr)) cell.classList.add('is-holiday');
          }

          if (conflictMsgs && conflictMsgs.length) {
            cell.classList.add('cell-conflict');
            cell.title = conflictMsgs.join('\n');
            const dot = document.createElement('span');
            dot.className = 'cell-conflict-dot';
            cell.appendChild(dot);
          }

          cell.addEventListener('mousedown', (e) => {
            if (e.button !== 0 || !brushActive) return;
            isPainting = true;
            paintCell('team', team.id, dateStr);
          });
          cell.addEventListener('mouseenter', () => {
            if (brushActive && isPainting) {
              paintCell('team', team.id, dateStr);
            }
          });
          cell.addEventListener('click', () => {
            if (!brushActive) {
              openCellModal('team', team.id, dateStr);
            }
          });
          cell.addEventListener('contextmenu', (e) => {
            e.preventDefault();
            clearCell('team', team.id, dateStr);
          });

          grid.appendChild(cell);
        });
      });
    } else {
      // Individual Person Utilization View
      project.people.forEach((person) => {
        let bookedDays = 0;
        let hasPersonConflict = false;
        const dayEntries = dates.map((dateStr) => {
          const matched = [];
          project.teams.forEach((team) => {
            if (!(team.memberIds || []).includes(person.id)) return;
            const b = team.bookings && team.bookings[dateStr];
            if (b) matched.push({ team, booking: b });
          });
          if (matched.some((m) => m.booking.type !== 'base')) bookedDays += 1;
          if (conflicts.byPersonDate.has(`${person.id}|${dateStr}`)) hasPersonConflict = true;
          return { dateStr, matched };
        });

        const leftCard = document.createElement('div');
        leftCard.className = `team-row-label ${hasPersonConflict ? 'has-conflict' : ''}`;
        leftCard.innerHTML = `
          <div class="team-meta-line">
            <span>${escapeHtml(person.role || 'ทีมงาน')} · จองแล้ว ${bookedDays} วัน</span>
            ${hasPersonConflict ? '<span class="conflict-pill">จองซ้ำ</span>' : ''}
          </div>
          <div class="team-members-line">${escapeHtml(person.name)}</div>
        `;
        leftCard.addEventListener('click', () => openPeopleModal());
        grid.appendChild(leftCard);

        dayEntries.forEach(({ dateStr, matched }) => {
          const cell = document.createElement('div');
          cell.className = 'grid-cell';
          const conflictMsg = conflicts.byPersonDate.get(`${person.id}|${dateStr}`);

          if (matched.length > 0) {
            const primary = matched[0];
            if (filterSiteId && primary.booking.siteId && filterSiteId !== primary.booking.siteId) {
              cell.classList.add('dimmed');
            }
            applyCellStyle(cell, primary.booking, project);
            cell.title = `${primary.team.name}: ${primary.booking.label}`;
            cell.addEventListener('click', () => openCellModal('team', primary.team.id, dateStr));
          } else {
            cell.classList.add('cell-empty');
            if (holidaySet.has(dateStr)) cell.classList.add('is-holiday');
            cell.title = 'ยังไม่ได้จัดลงทีมในวันนี้ (คลิกเพื่อดู/จัดทีม)';
          }

          if (conflictMsg) {
            cell.classList.add('cell-conflict');
            cell.title = conflictMsg;
            const dot = document.createElement('span');
            dot.className = 'cell-conflict-dot';
            cell.appendChild(dot);
          }

          grid.appendChild(cell);
        });
      });
    }
  }

  function renderSummaries(project, analytics) {
    const sec = document.getElementById('summarySection');
    const totalCards = analytics.siteSummaries.length + 1;
    sec.className = `summary-section ${totalCards === 4 ? 'has-4-cards' : ''}`;

    const siteCardsHtml = analytics.siteSummaries
      .map(({ site, uniqueCount, lines }) => {
        const pal = getSitePalette(site.id, project);
        const linesHtml = lines.length
          ? lines
              .map((line) => {
                const names = line.members
                  .map((id) => getPersonById(id, project))
                  .filter(Boolean)
                  .map((p) => p.name)
                  .join(' ');
                const peopleSuffix = names ? ` (${names})` : '';
                return `
                  <div class="summary-line">
                    <span class="summary-date">${escapeHtml(formatThaiRange(line.dates))}</span>
                    <span class="summary-desc">${escapeHtml(line.groupName + peopleSuffix)}</span>
                  </div>`;
              })
              .join('')
          : '<div class="summary-empty">ยังไม่มีรายการปฏิบัติงานในสถานที่นี้</div>';

        const noteText = site.note && site.note.trim()
          ? site.note.trim()
          : `คนที่ไปทั้งหมด ${uniqueCount} คน`;

        return `
          <article class="summary-card">
            <div class="summary-card-header" style="background:${pal.solidBg};">
              <span>${escapeHtml(site.name)}</span>
            </div>
            <div class="summary-card-body">
              ${linesHtml}
              <div class="summary-note">${escapeHtml(noteText)}</div>
            </div>
          </article>`;
      })
      .join('');

    const manifestRowsHtml = analytics.manifestRows.length
      ? analytics.manifestRows
          .map((leg) => {
            const names = leg.memberIds
              .map((id) => getPersonById(id, project))
              .filter(Boolean)
              .map((p) => p.name)
              .join(' ');
            return `
              <tr>
                <td class="summary-date">${escapeHtml(formatThaiShortDate(leg.date))}</td>
                <td>${escapeHtml(leg.route)}</td>
                <td class="manifest-col-count">${leg.memberIds.length}</td>
                <td>${escapeHtml(names)}</td>
              </tr>`;
          })
          .join('')
      : `<tr><td colspan="4" class="summary-empty" style="padding:10px 0;">ยังไม่มีรายการเดินทาง (เพิ่มช่องประเภท "เดินทาง")</td></tr>`;

    const vanSummaryText = analytics.totalVanTrips > 0
      ? ` + รถตู้ ${analytics.totalVanTrips} เที่ยว (${analytics.totalVanPeople} คน)`
      : '';

    const manifestHtml = `
      <article class="summary-card manifest-card">
        <div class="summary-card-header" style="background:#0F172A;">
          <span>เที่ยวเดินทาง</span>
        </div>
        <div class="summary-card-body">
          <table class="manifest-table">
            <thead>
              <tr>
                <th>วันที่</th>
                <th>เส้นทาง</th>
                <th class="manifest-col-count">คน</th>
                <th>รายชื่อ</th>
              </tr>
            </thead>
            <tbody>${manifestRowsHtml}</tbody>
          </table>
          <div class="manifest-footer">
            รวมเครื่องบิน ${analytics.totalFlightPersonTrips} คน-เที่ยว${escapeHtml(vanSummaryText)}
          </div>
        </div>
      </article>`;

    sec.innerHTML = siteCardsHtml + manifestHtml;
  }

  // ==================== Actions: Cell & Brush ====================
  function toggleHoliday(dateStr) {
    const project = getProject();
    if (!project.holidays) project.holidays = [];
    const idx = project.holidays.indexOf(dateStr);
    if (idx >= 0) project.holidays.splice(idx, 1);
    else project.holidays.push(dateStr);
    saveState();
    render();
  }

  function clearCell(kind, rowId, dateStr) {
    const project = getProject();
    if (kind === 'site') {
      if (project.siteOverview && project.siteOverview[rowId]) {
        delete project.siteOverview[rowId][dateStr];
      }
    } else {
      const team = project.teams.find((t) => t.id === rowId);
      if (team && team.bookings) {
        delete team.bookings[dateStr];
      }
    }
    saveState();
    render();
  }

  function paintCell(kind, rowId, dateStr, forcedSiteId) {
    const project = getProject();
    const brushType = document.getElementById('brushType').value;
    if (brushType === 'erase') {
      clearCell(kind, rowId, dateStr);
      return;
    }

    const siteId = forcedSiteId || document.getElementById('brushSite').value || (project.sites[0] && project.sites[0].id);
    const label = document.getElementById('brushLabel').value.trim() || window.ACTIVITY_TYPES[brushType].shortName;
    const mode = document.getElementById('brushMode').value;
    let route = document.getElementById('brushRoute').value.trim();

    if (brushType === 'travel' && !route) {
      const site = getSiteById(siteId, project);
      const base = project.baseCity || 'กทม.';
      if (site) {
        route = label.includes('กลับ') ? `${site.name} → ${base}` : `${base} → ${site.name}`;
      }
    }

    const payload = {
      siteId: brushType === 'base' ? null : siteId,
      type: brushType,
      label
    };
    if (brushType === 'travel') {
      payload.mode = mode;
      payload.route = route;
    }

    if (kind === 'site') {
      if (!project.siteOverview) project.siteOverview = {};
      if (!project.siteOverview[rowId]) project.siteOverview[rowId] = {};
      project.siteOverview[rowId][dateStr] = { label: payload.label, type: payload.type };
    } else {
      const team = project.teams.find((t) => t.id === rowId);
      if (!team) return;
      if (!team.bookings) team.bookings = {};
      team.bookings[dateStr] = payload;
    }
    saveState();
    render();
  }

  // ==================== Modal: Cell Editor ====================
  function openCellModal(kind, rowId, dateStr) {
    const project = getProject();
    editingCellContext = { kind, rowId, dateStr };

    const siteSel = document.getElementById('cellSite');
    siteSel.innerHTML = project.sites
      .map((s) => `<option value="${escapeHtml(s.id)}">${escapeHtml(s.name)}</option>`)
      .join('');

    let existing = null;
    let title = '';
    if (kind === 'site') {
      const site = getSiteById(rowId, project);
      existing = project.siteOverview && project.siteOverview[rowId] && project.siteOverview[rowId][dateStr];
      title = `ภาพรวมสถานที่: ${site ? site.name : ''}`;
      siteSel.value = rowId;
      siteSel.disabled = true;
    } else {
      const team = project.teams.find((t) => t.id === rowId);
      existing = team && team.bookings && team.bookings[dateStr];
      title = `Booking ทีม: ${team ? team.name : ''}`;
      siteSel.disabled = false;
      if (existing && existing.siteId) {
        siteSel.value = existing.siteId;
      } else if (project.sites[0]) {
        siteSel.value = project.sites[0].id;
      }
    }

    document.getElementById('cellModalTitle').textContent = title;
    document.getElementById('cellModalSub').textContent = `วันที่ ${formatThaiShortDate(dateStr)} (${dateStr})`;

    const typeSel = document.getElementById('cellType');
    typeSel.value = existing ? existing.type : 'work';

    document.getElementById('cellLabel').value = existing ? existing.label : '';
    document.getElementById('cellMode').value = (existing && existing.mode) || 'flight';
    document.getElementById('cellRoute').value = (existing && existing.route) || '';
    document.getElementById('cellSummaryGroup').value = (existing && existing.summaryGroup) || '';

    const hasExtra = !!(existing && existing.extraTravel);
    document.getElementById('cellHasExtraTravel').checked = hasExtra;
    document.getElementById('cellExtraMode').value = (existing && existing.extraTravel && existing.extraTravel.mode) || 'flight';
    document.getElementById('cellExtraRoute').value = (existing && existing.extraTravel && existing.extraTravel.route) || '';

    syncCellModalFields();
    renderCellPresets();
    document.getElementById('cellModal').hidden = false;
  }

  function syncCellModalFields() {
    const type = document.getElementById('cellType').value;
    const isTeam = editingCellContext && editingCellContext.kind === 'team';
    document.getElementById('cellTravelFields').hidden = type !== 'travel';
    document.getElementById('cellWorkExtraFields').hidden = !(isTeam && type === 'work');
    document.getElementById('cellExtraTravelDetail').hidden = !document.getElementById('cellHasExtraTravel').checked;
    document.getElementById('cellSite').disabled = (editingCellContext && editingCellContext.kind === 'site') || type === 'base';
  }

  function renderCellPresets() {
    const type = document.getElementById('cellType').value;
    const info = window.ACTIVITY_TYPES[type];
    const box = document.getElementById('cellPresets');
    if (!info) {
      box.innerHTML = '';
      return;
    }
    box.innerHTML = info.presets
      .map((p) => `<button type="button" class="preset-chip" data-preset="${escapeHtml(p)}">${escapeHtml(p.replace(/\n/g, ' / '))}</button>`)
      .join('');
  }

  // ==================== Modal: Team Editor ====================
  function openTeamModal(teamId) {
    const project = getProject();
    editingTeamId = teamId || null;
    const team = teamId ? project.teams.find((t) => t.id === teamId) : null;

    document.getElementById('teamModalTitle').textContent = team ? 'แก้ไขทีม & สมาชิก' : 'เพิ่มแถวทีม / Booking คนใหม่';
    document.getElementById('teamNameInput').value = team ? team.name : '';
    document.getElementById('btnDeleteTeam').hidden = !team;
    document.getElementById('quickAddPersonBox').hidden = true;

    const selected = new Set(team ? team.memberIds : []);
    renderTeamPeoplePicker(selected);
    document.getElementById('teamModal').hidden = false;
  }

  function renderTeamPeoplePicker(selectedSet) {
    const project = getProject();
    const container = document.getElementById('teamPeoplePicker');
    container.innerHTML = project.people
      .map((p) => {
        const isSel = selectedSet.has(p.id);
        return `
          <label class="person-pick-chip ${isSel ? 'selected' : ''}">
            <input type="checkbox" value="${escapeHtml(p.id)}" ${isSel ? 'checked' : ''} />
            <div>
              <div class="person-pick-name">${escapeHtml(p.name)}</div>
              <div class="person-pick-role">${escapeHtml(p.role || 'ทีมงาน')}</div>
            </div>
          </label>`;
      })
      .join('');
    document.getElementById('teamSelectedCount').textContent = selectedSet.size;
  }

  // ==================== Modal: People Roster ====================
  function openPeopleModal() {
    renderPeopleRoster();
    document.getElementById('peopleModal').hidden = false;
  }

  function renderPeopleRoster() {
    const project = getProject();
    const dates = getDateList(project.startDate, project.endDate);
    const tbody = document.getElementById('peopleRosterBody');

    tbody.innerHTML = project.people
      .map((person) => {
        let days = 0;
        const teamNames = [];
        project.teams.forEach((team) => {
          if ((team.memberIds || []).includes(person.id)) {
            teamNames.push(team.name);
            dates.forEach((d) => {
              const b = team.bookings && team.bookings[d];
              if (b && b.type !== 'base') days += 1;
            });
          }
        });
        return `
          <tr>
            <td><input type="text" class="form-control person-edit-field" data-person-id="${escapeHtml(person.id)}" data-field="name" value="${escapeHtml(person.name)}" style="padding:4px 8px;font-weight:700;" /></td>
            <td><input type="text" class="form-control person-edit-field" data-person-id="${escapeHtml(person.id)}" data-field="role" value="${escapeHtml(person.role || '')}" style="padding:4px 8px;" /></td>
            <td><input type="text" class="form-control person-edit-field" data-person-id="${escapeHtml(person.id)}" data-field="base" value="${escapeHtml(person.base || 'กทม.')}" style="padding:4px 8px;width:78px;" /></td>
            <td><strong>${days}</strong> วัน (${escapeHtml(teamNames.join(', ') || 'ยังไม่สังกัดทีม')})</td>
            <td>${days > 0 ? '<span style="color:#059669;font-weight:700;">Booked</span>' : '<span style="color:#94A3B8;">ว่าง</span>'}</td>
            <td style="text-align:right;">
              <button type="button" class="btn btn-ghost btn-xs" data-del-person="${escapeHtml(person.id)}" style="color:#DC2626;">ลบ</button>
            </td>
          </tr>`;
      })
      .join('');
  }

  // ==================== Modal: Sites Manager ====================
  function openSitesModal() {
    const colorSel = document.getElementById('newSiteColor');
    colorSel.innerHTML = Object.values(window.SITE_PALETTES)
      .map((pal) => `<option value="${pal.id}">${pal.name}</option>`)
      .join('');
    renderSitesManageList();
    document.getElementById('sitesModal').hidden = false;
  }

  function renderSitesManageList() {
    const project = getProject();
    const listEl = document.getElementById('sitesList');
    const paletteOptions = Object.values(window.SITE_PALETTES);

    listEl.innerHTML = project.sites
      .map((site) => {
        const pal = getSitePalette(site.id, project);
        const opts = paletteOptions
          .map((p) => `<option value="${p.id}" ${p.id === site.color ? 'selected' : ''}>${p.name}</option>`)
          .join('');
        return `
          <div class="site-manage-card" data-site-card="${escapeHtml(site.id)}">
            <div class="site-manage-top">
              <span class="site-dot" style="background:${pal.dot};width:12px;height:12px;"></span>
              <input type="text" class="form-control site-edit-name" value="${escapeHtml(site.name)}" data-site-id="${escapeHtml(site.id)}" />
              <select class="form-control form-w-md site-edit-color" data-site-id="${escapeHtml(site.id)}">${opts}</select>
              <button type="button" class="btn btn-danger-outline" data-del-site="${escapeHtml(site.id)}">ลบ</button>
            </div>
            <input type="text" class="form-control site-edit-note" value="${escapeHtml(site.note || '')}" placeholder="หมายเหตุในการ์ดสรุปด้านล่าง (เว้นว่างเพื่อให้ระบบนับคนอัตโนมัติ)" data-site-id="${escapeHtml(site.id)}" />
          </div>`;
      })
      .join('');
  }

  // ==================== Modal: Project Settings ====================
  function openSettingsModal() {
    const project = getProject();
    document.getElementById('setEyebrow').value = project.eyebrow || '';
    document.getElementById('setTitle').value = project.title || '';
    document.getElementById('setSubtitle').value = project.subtitle || '';
    document.getElementById('setStartDate').value = project.startDate;
    document.getElementById('setEndDate').value = project.endDate;
    document.getElementById('setBaseCity').value = project.baseCity || 'กทม.';
    document.getElementById('settingsModal').hidden = false;
  }

  // ==================== Event Bindings ====================
  function bindEvents() {
    document.addEventListener('mouseup', () => {
      isPainting = false;
    });

    // Close modals
    document.querySelectorAll('[data-close]').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.getElementById(btn.getAttribute('data-close')).hidden = true;
      });
    });

    document.querySelectorAll('.modal-backdrop').forEach((bd) => {
      bd.addEventListener('click', (e) => {
        if (e.target === bd) bd.hidden = true;
      });
    });

    // Project Switcher & Actions
    document.getElementById('projectSelect').addEventListener('change', (e) => {
      appState.activeProjectId = e.target.value;
      filterSiteId = null;
      syncNotice = null;
      saveState(false);
      render();
    });

    document.getElementById('btnNewProject').addEventListener('click', () => {
      const p = window.createBlankProject();
      p._dirty = true;
      appState.projects.push(p);
      appState.activeProjectId = p.id;
      filterSiteId = null;
      saveState(false);
      render();
    });

    document.getElementById('btnDuplicateProject').addEventListener('click', () => {
      const cur = getProject();
      const copy = stripInternalFields(cur);
      copy.id = 'proj-' + Date.now();
      copy.title = `${cur.title} (สำเนา)`;
      copy._dirty = true;
      appState.projects.push(copy);
      appState.activeProjectId = copy.id;
      saveState(false);
      render();
    });

    async function deleteCurrentProject() {
      const cur = getProject();
      const isLast = appState.projects.length <= 1;
      const msg = isLast
        ? `นี่เป็นแผนสุดท้ายในระบบ ต้องการลบ "${cur.title}" และเริ่มเป็น Template เปล่าใหม่ใช่หรือไม่?`
        : `ต้องการลบแผนงาน "${cur.title}" ใช่หรือไม่?`;
      if (!confirm(msg)) return;

      if (supabaseClient && cur._cloudVersion) {
        try {
          lastSelfPublishId = cur.id;
          lastSelfPublishAt = Date.now();
          await supabaseClient
            .from('booking_projects')
            .update({
              deleted: true,
              version: Number(cur._cloudVersion) + 1,
              updated_by: localStorage.getItem(AUTHOR_KEY) || 'ทีมงาน',
              updated_at: new Date().toISOString()
            })
            .eq('id', cur.id);
        } catch (e) {
          console.warn('Cloud soft-delete failed:', e);
        }
      }

      if (isLast) {
        const fresh = window.createBlankProject();
        appState.projects = [fresh];
        appState.activeProjectId = fresh.id;
      } else {
        appState.projects = appState.projects.filter((p) => p.id !== cur.id);
        appState.activeProjectId = appState.projects[0].id;
      }
      filterSiteId = null;
      saveState(false);
      render();
      document.getElementById('settingsModal').hidden = true;
    }

    document.getElementById('btnDeleteProjectToolbar').addEventListener('click', deleteCurrentProject);

    // Cloud Sync & Publish Events
    document.getElementById('btnCloudStatus').addEventListener('click', openCloudModal);
    document.getElementById('btnPublishCloud').addEventListener('click', openPublishModal);

    document.getElementById('publishForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const author = document.getElementById('publishAuthorInput').value.trim();
      if (!author) return;
      const note = document.getElementById('publishNoteInput').value.trim();
      publishCurrentProject(author, note);
    });

    document.getElementById('cloudForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const url = document.getElementById('cloudUrlInput').value.trim();
      const key = document.getElementById('cloudKeyInput').value.trim();
      const msgEl = document.getElementById('cloudTestMessage');
      if (!url || !key) {
        msgEl.hidden = false;
        msgEl.className = 'cloud-test-msg err';
        msgEl.textContent = 'กรุณากรอก Supabase Project URL และ Anon Key ให้ครบ';
        return;
      }
      localStorage.setItem(CLOUD_CFG_KEY, JSON.stringify({ url, anonKey: key }));
      msgEl.hidden = false;
      msgEl.className = 'cloud-test-msg ok';
      msgEl.textContent = 'กำลังทดสอบเชื่อมต่อและดึงข้อมูล...';
      const ok = await initCloudClient(true);
      if (ok && !cloudErrorMsg) {
        msgEl.className = 'cloud-test-msg ok';
        msgEl.textContent = '✓ เชื่อมต่อและซิงก์ข้อมูลเรียบร้อยแล้ว!';
      } else {
        msgEl.className = 'cloud-test-msg err';
        msgEl.textContent = `✕ เชื่อมต่อไม่สำเร็จ: ${cloudErrorMsg || 'ตรวจสอบ URL / Key หรือรัน supabase_schema.sql ก่อน'}`;
      }
    });

    document.getElementById('btnDisconnectCloud').addEventListener('click', async () => {
      localStorage.removeItem(CLOUD_CFG_KEY);
      if (cloudChannel && supabaseClient) {
        try {
          await supabaseClient.removeChannel(cloudChannel);
        } catch (e) {}
      }
      supabaseClient = null;
      cloudChannel = null;
      cloudConnected = false;
      cloudErrorMsg = '';
      render();
      document.getElementById('cloudModal').hidden = true;
    });

    document.getElementById('btnPullCloudNow').addEventListener('click', async () => {
      const msgEl = document.getElementById('cloudTestMessage');
      const res = await pullFromCloud({ silent: false });
      msgEl.hidden = false;
      if (res.ok) {
        msgEl.className = 'cloud-test-msg ok';
        msgEl.textContent = `✓ ดึงข้อมูลล่าสุดจาก Cloud แล้ว (${res.count} แผน)`;
      } else {
        msgEl.className = 'cloud-test-msg err';
        msgEl.textContent = `✕ ${res.error}`;
      }
    });

    // View Mode Toggle
    document.getElementById('viewTeamBtn').addEventListener('click', () => {
      viewMode = 'team';
      document.getElementById('viewTeamBtn').classList.add('active');
      document.getElementById('viewPersonBtn').classList.remove('active');
      render();
    });

    document.getElementById('viewPersonBtn').addEventListener('click', () => {
      viewMode = 'person';
      document.getElementById('viewPersonBtn').classList.add('active');
      document.getElementById('viewTeamBtn').classList.remove('active');
      if (brushActive) toggleBrush(false);
      render();
    });

    // Brush Mode
    function toggleBrush(force) {
      brushActive = typeof force === 'boolean' ? force : !brushActive;
      document.getElementById('btnToggleBrush').classList.toggle('active', brushActive);
      document.getElementById('brushBar').hidden = !brushActive;
      if (brushActive && viewMode !== 'team') {
        viewMode = 'team';
        document.getElementById('viewTeamBtn').classList.add('active');
        document.getElementById('viewPersonBtn').classList.remove('active');
        render();
      }
    }
    document.getElementById('btnToggleBrush').addEventListener('click', () => toggleBrush());
    document.getElementById('btnCloseBrush').addEventListener('click', () => toggleBrush(false));

    // Header site filter pills
    document.getElementById('headerSitePills').addEventListener('click', (e) => {
      const pill = e.target.closest('[data-filter-site]');
      if (!pill) return;
      const id = pill.getAttribute('data-filter-site');
      filterSiteId = filterSiteId === id ? null : id;
      render();
    });

    // Clicking title/subtitle opens Settings
    ['boardEyebrow', 'boardTitle', 'boardSubtitle'].forEach((id) => {
      document.getElementById(id).addEventListener('click', openSettingsModal);
    });

    // Top bar modal triggers
    document.getElementById('btnManagePeople').addEventListener('click', openPeopleModal);
    document.getElementById('btnManageSites').addEventListener('click', openSitesModal);
    document.getElementById('btnProjectSettings').addEventListener('click', openSettingsModal);
    document.getElementById('btnAddTeamRow').addEventListener('click', () => openTeamModal(null));
    document.getElementById('btnAddSiteQuick').addEventListener('click', openSitesModal);

    // Poster / Print Mode
    document.getElementById('btnPosterMode').addEventListener('click', () => {
      document.body.classList.add('poster-mode');
      document.getElementById('posterExitBar').hidden = false;
    });
    document.getElementById('btnExitPoster').addEventListener('click', () => {
      document.body.classList.remove('poster-mode');
      document.getElementById('posterExitBar').hidden = true;
    });
    document.getElementById('btnPrintBoard').addEventListener('click', () => window.print());

    // Export / Import JSON
    document.getElementById('btnExportJson').addEventListener('click', () => {
      const project = getProject();
      const blob = new Blob([JSON.stringify(project, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${project.id || 'booking-plan'}.json`;
      a.click();
      URL.revokeObjectURL(url);
    });

    document.getElementById('inputImportJson').addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const imported = JSON.parse(reader.result);
          if (!imported.sites || !imported.teams || !imported.startDate || !imported.endDate) {
            alert('รูปแบบไฟล์ JSON ไม่ถูกต้อง');
            return;
          }
          imported.id = 'proj-' + Date.now();
          appState.projects.push(imported);
          appState.activeProjectId = imported.id;
          saveState();
          render();
        } catch (err) {
          alert('ไม่สามารถอ่านไฟล์ JSON ได้');
        }
      };
      reader.readAsText(file);
      e.target.value = '';
    });

    // Cell Modal Events
    document.getElementById('cellType').addEventListener('change', () => {
      syncCellModalFields();
      renderCellPresets();
    });
    document.getElementById('cellHasExtraTravel').addEventListener('change', syncCellModalFields);

    document.getElementById('cellPresets').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-preset]');
      if (!btn) return;
      const preset = btn.getAttribute('data-preset');
      document.getElementById('cellLabel').value = preset;
      const type = document.getElementById('cellType').value;
      if (type === 'travel' && !document.getElementById('cellRoute').value.trim()) {
        const project = getProject();
        const site = getSiteById(document.getElementById('cellSite').value, project);
        const base = project.baseCity || 'กทม.';
        if (site) {
          document.getElementById('cellRoute').value = preset.includes('กลับ') ? `${site.name} → ${base}` : `${base} → ${site.name}`;
        }
      }
    });

    document.getElementById('btnClearCell').addEventListener('click', () => {
      if (!editingCellContext) return;
      clearCell(editingCellContext.kind, editingCellContext.rowId, editingCellContext.dateStr);
      document.getElementById('cellModal').hidden = true;
    });

    document.getElementById('cellForm').addEventListener('submit', (e) => {
      e.preventDefault();
      if (!editingCellContext) return;
      const project = getProject();
      const { kind, rowId, dateStr } = editingCellContext;
      const type = document.getElementById('cellType').value;
      const siteId = type === 'base' ? null : document.getElementById('cellSite').value;
      const label = document.getElementById('cellLabel').value.trim() || window.ACTIVITY_TYPES[type].shortName;

      if (kind === 'site') {
        if (!project.siteOverview) project.siteOverview = {};
        if (!project.siteOverview[rowId]) project.siteOverview[rowId] = {};
        project.siteOverview[rowId][dateStr] = { label, type };
      } else {
        const team = project.teams.find((t) => t.id === rowId);
        if (team) {
          if (!team.bookings) team.bookings = {};
          const entry = { siteId, type, label };
          if (type === 'travel') {
            entry.mode = document.getElementById('cellMode').value;
            entry.route = document.getElementById('cellRoute').value.trim();
          }
          if (type === 'work') {
            const sg = document.getElementById('cellSummaryGroup').value.trim();
            if (sg) entry.summaryGroup = sg;
            if (document.getElementById('cellHasExtraTravel').checked) {
              const exRoute = document.getElementById('cellExtraRoute').value.trim();
              if (exRoute) {
                entry.extraTravel = {
                  mode: document.getElementById('cellExtraMode').value,
                  route: exRoute
                };
              }
            }
          }
          team.bookings[dateStr] = entry;
        }
      }
      saveState();
      render();
      document.getElementById('cellModal').hidden = true;
    });

    // Team Modal Events
    document.getElementById('teamPeoplePicker').addEventListener('change', () => {
      const checked = document.querySelectorAll('#teamPeoplePicker input[type="checkbox"]:checked');
      document.querySelectorAll('#teamPeoplePicker .person-pick-chip').forEach((chip) => {
        const cb = chip.querySelector('input');
        chip.classList.toggle('selected', cb.checked);
      });
      document.getElementById('teamSelectedCount').textContent = checked.length;
    });

    document.getElementById('btnQuickAddPerson').addEventListener('click', () => {
      const box = document.getElementById('quickAddPersonBox');
      box.hidden = !box.hidden;
    });

    document.getElementById('btnSaveQuickPerson').addEventListener('click', () => {
      const nameEl = document.getElementById('quickPersonName');
      const roleEl = document.getElementById('quickPersonRole');
      const name = nameEl.value.trim();
      if (!name) return;
      const project = getProject();
      const newPerson = {
        id: 'p-' + Date.now(),
        name,
        role: roleEl.value.trim() || 'ทีมงาน',
        base: project.baseCity || 'กทม.'
      };
      project.people.push(newPerson);
      const selected = new Set(
        Array.from(document.querySelectorAll('#teamPeoplePicker input[type="checkbox"]:checked')).map((el) => el.value)
      );
      selected.add(newPerson.id);
      nameEl.value = '';
      roleEl.value = '';
      document.getElementById('quickAddPersonBox').hidden = true;
      saveState();
      renderTeamPeoplePicker(selected);
    });

    document.getElementById('teamForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const project = getProject();
      const name = document.getElementById('teamNameInput').value.trim();
      if (!name) return;
      const memberIds = Array.from(
        document.querySelectorAll('#teamPeoplePicker input[type="checkbox"]:checked')
      ).map((cb) => cb.value);

      if (editingTeamId) {
        const team = project.teams.find((t) => t.id === editingTeamId);
        if (team) {
          team.name = name;
          team.memberIds = memberIds;
        }
      } else {
        project.teams.push({
          id: 'team-' + Date.now(),
          name,
          memberIds,
          bookings: {}
        });
      }
      saveState();
      render();
      document.getElementById('teamModal').hidden = true;
    });

    document.getElementById('btnDeleteTeam').addEventListener('click', () => {
      if (!editingTeamId) return;
      const project = getProject();
      project.teams = project.teams.filter((t) => t.id !== editingTeamId);
      saveState();
      render();
      document.getElementById('teamModal').hidden = true;
    });

    // People Roster Modal Events
    document.getElementById('addPersonForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const project = getProject();
      const name = document.getElementById('newPersonName').value.trim();
      if (!name) return;
      project.people.push({
        id: 'p-' + Date.now(),
        name,
        role: document.getElementById('newPersonRole').value.trim() || 'ทีมงาน',
        base: document.getElementById('newPersonBase').value.trim() || 'กทม.'
      });
      document.getElementById('newPersonName').value = '';
      document.getElementById('newPersonRole').value = '';
      saveState();
      renderPeopleRoster();
      render();
    });

    document.getElementById('peopleRosterBody').addEventListener('input', (e) => {
      if (!e.target.classList.contains('person-edit-field')) return;
      const pid = e.target.getAttribute('data-person-id');
      const field = e.target.getAttribute('data-field');
      const project = getProject();
      const person = getPersonById(pid, project);
      if (!person) return;
      person[field] = e.target.value;
      saveState();
      render();
    });

    document.getElementById('peopleRosterBody').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-del-person]');
      if (!btn) return;
      const pid = btn.getAttribute('data-del-person');
      const project = getProject();
      project.people = project.people.filter((p) => p.id !== pid);
      project.teams.forEach((t) => {
        t.memberIds = (t.memberIds || []).filter((id) => id !== pid);
      });
      saveState();
      renderPeopleRoster();
      render();
    });

    // Sites Modal Events
    document.getElementById('addSiteForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const project = getProject();
      const name = document.getElementById('newSiteName').value.trim();
      if (!name) return;
      project.sites.push({
        id: 'site-' + Date.now(),
        name,
        color: document.getElementById('newSiteColor').value || 'blue',
        note: ''
      });
      document.getElementById('newSiteName').value = '';
      saveState();
      renderSitesManageList();
      render();
    });

    document.getElementById('sitesList').addEventListener('input', (e) => {
      const project = getProject();
      const siteId = e.target.getAttribute('data-site-id');
      if (!siteId) return;
      const site = getSiteById(siteId, project);
      if (!site) return;
      if (e.target.classList.contains('site-edit-name')) site.name = e.target.value;
      if (e.target.classList.contains('site-edit-note')) site.note = e.target.value;
      saveState();
      render();
    });

    document.getElementById('sitesList').addEventListener('change', (e) => {
      const project = getProject();
      const siteId = e.target.getAttribute('data-site-id');
      if (!siteId) return;
      const site = getSiteById(siteId, project);
      if (!site) return;
      if (e.target.classList.contains('site-edit-color')) {
        site.color = e.target.value;
        saveState();
        renderSitesManageList();
        render();
      }
    });

    document.getElementById('sitesList').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-del-site]');
      if (!btn) return;
      const siteId = btn.getAttribute('data-del-site');
      const project = getProject();
      if (project.sites.length <= 1) {
        alert('ต้องมีอย่างน้อย 1 สถานที่');
        return;
      }
      project.sites = project.sites.filter((s) => s.id !== siteId);
      if (filterSiteId === siteId) filterSiteId = null;
      saveState();
      renderSitesManageList();
      render();
    });

    // Settings Modal Events
    document.getElementById('settingsForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const project = getProject();
      const s = document.getElementById('setStartDate').value;
      const end = document.getElementById('setEndDate').value;
      if (parseISODate(s) > parseISODate(end)) {
        alert('วันที่เริ่มต้นต้องไม่มากกว่าวันที่สิ้นสุด');
        return;
      }
      project.eyebrow = document.getElementById('setEyebrow').value.trim();
      project.title = document.getElementById('setTitle').value.trim();
      project.subtitle = document.getElementById('setSubtitle').value.trim();
      project.startDate = s;
      project.endDate = end;
      project.baseCity = document.getElementById('setBaseCity').value.trim() || 'กทม.';
      saveState();
      render();
      document.getElementById('settingsModal').hidden = true;
    });

    document.getElementById('btnDeleteProject').addEventListener('click', deleteCurrentProject);

    document.getElementById('btnResetDemo').addEventListener('click', () => {
      const def = window.createDefaultProject();
      const idx = appState.projects.findIndex((p) => p.id === def.id);
      if (idx >= 0) appState.projects[idx] = def;
      else appState.projects.unshift(def);
      appState.activeProjectId = def.id;
      filterSiteId = null;
      saveState();
      render();
      document.getElementById('settingsModal').hidden = true;
    });
  }

  function renderDemoFooter() {
    const el = document.getElementById('appVersionFooter');
    if (!el) return;
    const now = new Date();
    const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startMidnight = parseISODate(DEMO_START_DATE);
    const msPerDay = 24 * 60 * 60 * 1000;
    const elapsed = Math.floor((todayMidnight - startMidnight) / msPerDay);
    const daysLeft = DEMO_DURATION_DAYS - Math.max(0, elapsed);

    if (daysLeft > 0) {
      el.innerHTML = `<span title="เริ่มทดลอง ${DEMO_START_DATE} (ครบกำหนดหลัง ${DEMO_DURATION_DAYS} วัน)">${APP_VERSION} · Demo (เหลือ ${daysLeft} วัน)</span>`;
    } else {
      el.innerHTML = `<span title="ครบกำหนด Demo ${DEMO_DURATION_DAYS} วัน (ยังใช้งานต่อได้)">${APP_VERSION} · ครบกำหนด Demo</span>`;
    }
  }

  // ==================== Init ====================
  bindEvents();
  render();
  renderDemoFooter();
  initCloudClient(true);
})();

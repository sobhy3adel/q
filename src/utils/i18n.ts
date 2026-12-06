import { ColorMode, EditableCategory, Language, TabId, UiStyleId } from '../types/league';

export const APP_LOGO_URL =
  'https://yvwgbcmavsjfhnpaztwv.supabase.co/storage/v1/object/public/Storage/leaguelogo%20(1).png';
export const PPT_LOGO_URL =
  'https://yvwgbcmavsjfhnpaztwv.supabase.co/storage/v1/object/public/Storage/Picture3%20(1).png';

export interface AppStrings {
  appTitle: string;
  documentTitle: string;
  navAriaLabel: string;
  quickNavAriaLabel: string;
  tabs: Record<TabId, string>;
  fullscreen: string;
  exitFullscreen: string;
  splash: {
    subtitle: string;
    skip: string;
  };
  toolbar: {
    ariaLabel: string;
    currentClassLabel: string;
    noClasses: string;
    newClass: string;
    undo: string;
    timerButton: string;
    spotlight: string;
    autoLabelOn: string;
    autoLabelOff: string;
    autoSpotlightOn: string;
    autoSpotlightOff: string;
    mute: string;
    unmute: string;
    lightTheme: string;
    darkTheme: string;
    colorModeLabel: string;
    colorModes: Record<ColorMode, string>;
    uiStyleLabel: string;
    uiStyles: Record<UiStyleId, { name: string; desc: string }>;
    help: string;
    switchLangLabel: string;
    switchLangButton: string;
    backupFileButton: string;
    backupFileLinked: string;
    backupSameFolderLinked: string;
    backupNeedsPermission: string;
    saveButton: string;
    saveButtonTitle: string;
    savedButton: string;
    commandDockStandings: string;
    commandDockActivity: string;
    commandDockTotalStudents: string;
    statementButton: string;
    statementButtonTitle: string;
  };
  activityTimer: {
    title: string;
    defaultLabel: string;
    labelPlaceholder: string;
    readySubtitle: string;
    runningSubtitle: string;
    timesUp: string;
    start: string;
    pause: string;
    reset: string;
    dockCorner: string;
    expandFullscreen: string;
    switchCorner: string;
    compactPanel: string;
    expandPanel: string;
  };
  categories: Record<EditableCategory | 'competitionPoints', string>;
  pointsBoard: {
    pickClassTitle: string;
    emptySubtitle: string;
    demoClass: string;
    newClass: string;
    importBackup: string;
    restoreDeletedHint: (n: number) => string;
    openTrashBtn: string;
    searchPlaceholder: string;
    interactiveView: string;
    tableView: string;
    addStudents: string;
    noStudents: string;
    overtakeLeader: (name: string) => string;
    overtakeClimb: (name: string, passed: string, rank: number) => string;
    climbedTitle: (diff: number) => string;
    tableStudentCol: string;
    tablePointsCol: string;
    tableActionsCol: string;
    editAria: (name: string) => string;
    deleteAria: (name: string) => string;
    moveAria: (name: string) => string;
    dragToMoveAria: (name: string) => string;
    moveToClassTitle: (name: string) => string;
    dropDockTitle: string;
    dropHereAction: (className: string) => string;
  };
  standings: {
    emptyTitle: string;
    title: string;
    studentsCount: (n: number) => string;
    sendToMatch: string;
    progressBannerTitle: string;
    progressDrawTitle: string;
    progressWinnerLabel: (name: string, pts: number) => string;
    beforeRank: (r: number) => string;
    afterRank: (r: number) => string;
    beforePts: (p: number) => string;
    afterPts: (p: number) => string;
    dismissProgress: string;
  };
  matchArena: {
    needTwoStudents: string;
    mode1v1: string;
    modeTeams: string;
    quickDraw: string;
    liveTitle: string;
    startWithLineups: string;
    lineupsBadge: string;
    lineupsTitle: string;
    playersCount: (n: number) => string;
    kickoffNow: string;
    skipIntro: string;
    pause: string;
    timer: string;
    resetTimerAria: string;
    goalBanner: string;
    goalButton: string;
    winnerPointsLabel: string;
    finishMatch: string;
    playerOneLabel: string;
    playerTwoLabel: string;
    defaultPlayer1: string;
    defaultPlayer2: string;
    defaultTeamA: string;
    defaultTeamB: string;
    pickByWheel: string;
    wheelDraftHome: string;
    wheelDraftAway: string;
    spinAgain: string;
    confirmPick: string;
    winnerBannerKicker: string;
    winnerBannerTitle: (name: string) => string;
    drawBannerTitle: string;
    awardedNotice: (pts: number) => string;
    goToStandingsProgress: string;
    spinTeamWheel: string;
    spinHomeTeamWheel: string;
    spinAwayTeamWheel: string;
    activeAnswerer: string;
    teamWheelNote: (teamName: string) => string;
    remainingInTeam: (remaining: number, total: number) => string;
    resetTeamTurns: string;
    matchProgressBreakdownTitle: string;
    noPointsChangeDraw: string;
    wasLabel: string;
    nowLabel: string;
  };
  randomDraw: {
    noStudents: string;
    title: string;
    noRepeat: string;
    allowRepeat: string;
    reset: string;
    spinning: string;
    spinButton: string;
    promptTitle: string;
    rankAndPoints: (rank: number, pts: number) => string;
    sendSide1: string;
    sendSide2: string;
    selectedKicker: string;
    selectedBadge: string;
    selectedSubtitle: string;
    totalPointsLabel: string;
    closeCard: string;
  };
  classesView: {
    title: string;
    newClass: string;
    editCurrent: string;
    empty: string;
    demoClass: string;
    studentsCount: (n: number) => string;
    leaderPrefix: (name: string, pts: number) => string;
    open: string;
    opened: string;
    deleteAria: (name: string) => string;
    importJson: string;
    exportJson: string;
    dragHint: string;
    noStudentsInClass: string;
    dropHereLabel: (className: string) => string;
    lockedRosterHint: string;
    movingBadge: (className: string) => string;
    quickMoveLabel: string;
    deletedSectionTitle: string;
    deletedCountBadge: (n: number) => string;
    deletedAtPrefix: (timeStr: string) => string;
    restoreClassBtn: string;
    permanentDeleteBtn: string;
    confirmPermanentDeleteBtn: string;
    deletedHint: string;
  };
  ticker: {
    prevAria: string;
    nextAria: string;
    playAria: string;
    pauseAria: string;
    historyAria: string;
    historyTitle: string;
    clearHistory: string;
    closeAria: string;
    topRaceTag: string;
    statsTag: string;
  };
  spotlight: {
    liveBadge: string;
    dismissAria: string;
    nextAria: string;
    rankLabel: (rank: number, totalPts: number) => string;
    categories: {
      mvp: { kicker: string; subtitle: string; statLabel: string };
      concentration: { kicker: string; subtitle: string; statLabel: string };
      oralExam: { kicker: string; subtitle: string; statLabel: string };
      commitment: { kicker: string; subtitle: string; statLabel: string };
      behavior: { kicker: string; subtitle: string; statLabel: string };
    };
  };
  modals: {
    closeAria: string;
    cancel: string;
    save: string;
    createClassTitle: string;
    classNameLabel: string;
    classNamePlaceholder: string;
    studentsListLabel: string;
    studentCountSuffix: (n: number) => string;
    studentsPlaceholder: string;
    passwordOptionalLabel: string;
    passwordPlaceholder: string;
    createClassSubmit: string;
    errClassName: string;
    errOneStudent: string;
    pickJsonOnCreateLabel: string;
    pickJsonOnCreateHint: string;
    linkedJsonActiveLabel: (filename: string) => string;
    pickNewJsonInsteadLabel: string;
    exeAutoBackupActive: string;
    exePickOtherLocationLabel: string;
    addStudentsTitle: string;
    addStudentsHint: string;
    addStudentsPlaceholder: string;
    addSubmit: (n: number) => string;
    editStudentTitle: string;
    editClassTitle: string;
    changePasswordLabel: string;
    keepPasswordPlaceholder: string;
    saveChanges: string;
    unlockClassTitle: (name: string) => string;
    enterPasswordLabel: string;
    wrongPassword: string;
    unlockButton: string;
    helpTitle: string;
    helpSections: { title: string; body: string }[];
  };
  toasts: {
    createdClass: (name: string) => string;
    createdClassAndLinked: (className: string, fileName: string) => string;
    createdClassAndDownloaded: (className: string, fileName: string) => string;
    createdClassPickerCancelled: (className: string) => string;
    createdClassExeSameFolder: (className: string, fileName: string) => string;
    loadedDemo: string;
    undone: string;
    addedStudents: (n: number) => string;
    updated: string;
    deleted: string;
    matchDraw: string;
    matchWin: (name: string, pts: number) => string;
    invalidFile: string;
    importedClasses: (n: number) => string;
    readFileError: string;
    exported: string;
    backupSaved: string;
    backupSavedBrowserOnly: string;
    sameFolderConnected: string;
    clearedNews: string;
    unlockedClass: string;
    noSpotlightData: string;
    movedStudent: (studentName: string, className: string) => string;
    classMovedToTrash: (name: string) => string;
    classRestored: (name: string) => string;
    classDeletedForever: string;
    unlinkedDiskFile: string;
    firstClassBackupCreated: string;
  };
  backupCenter: {
    title: string;
    statusSameFolder: string;
    statusHandle: string;
    statusNeedsPermission: string;
    statusBrowserOnly: string;
    fileLabel: string;
    fileNameInputLabel: string;
    fileNamePlaceholder: string;
    lastSyncLabel: string;
    notSyncedYet: string;
    sameFolderDesc: string;
    browserOnlyDesc: string;
    iframeHint: string;
    openStandaloneBtn: string;
    pickFolderBtn: string;
    resumePermissionBtn: string;
    unlinkDiskHandleBtn: string;
    saveNowBtn: string;
    exportJsonBtn: string;
    importJsonBtn: string;
    firstClassBannerTitle: string;
    firstClassBannerDesc: string;
    fileProtocolHint: string;
    saveBackupNowPickBtn: string;
  };
  statement: {
    title: string;
    subtitle: string;
    searchPlaceholder: string;
    studentsHeading: (count: number) => string;
    noStudents: string;
    pickStudentPrompt: string;
    totalPointsLabel: string;
    rankLabel: (rank: number) => string;
    eventsCountLabel: (n: number) => string;
    chartTitle: string;
    chartSubtitle: string;
    historyTableTitle: string;
    colDate: string;
    colReason: string;
    colCategory: string;
    colBeforeAfter: string;
    colDelta: string;
    baselineNote: string;
    manualPlusNote: (cat: string) => string;
    manualMinusNote: (cat: string) => string;
    drawBonusNote: (cat: string) => string;
    noHistoryYet: string;
    categoriesBreakdown: string;
    summaryGain: string;
    summaryLoss: string;
    summaryNet: string;
    tooltipBalance: (before: number, after: number) => string;
    matchesRecord: (w: number, d: number, l: number) => string;
    clickNodeHint: string;
  };
  footer: {
    producedBy: string;
    facebookLabel: string;
    whatsappLabel: string;
  };
  auth: {
    checkingSession: string;
    loginTitle: string;
    loginSubtitle: string;
    usernameLabel: string;
    usernamePlaceholder: string;
    passwordLabel: string;
    passwordPlaceholder: string;
    signInButton: string;
    signingIn: string;
    showPasswordAria: string;
    hidePasswordAria: string;
    errRequired: string;
    errInvalidCredentials: string;
    errAccountExpired: string;
    errAccountSuspended: string;
    errNetwork: string;
    supportHint: string;
    daysLeft: (days: number) => string;
    expiresToday: string;
    offlineBadge: string;
    logoutButton: string;
    sessionExpiredTitle: string;
    sessionExpiredMessage: string;
    offlineTamperedTitle: string;
    offlineTamperedMessage: string;
    backToLogin: string;
  };
  trial: {
    badgeLabel: string;
    bannerSummary: (maxClasses: number, maxStudents: number) => string;
    upgradeButton: string;
    freeTrialCardTitle: string;
    freeTrialCardDesc: (durationLabel: string, maxClasses: number, maxStudents: number) => string;
    startFreeTrialBtn: string;
    startingFreeTrial: string;
    errTrialUnavailable: string;
    modalTitle: string;
    reasonClasses: (maxClasses: number) => string;
    reasonStudents: (maxStudents: number) => string;
    reasonBackup: string;
    reasonMatch: string;
    reasonStatement: string;
    reasonTimer: string;
    reasonSpotlight: string;
    reasonThemes: string;
    reasonPassword: string;
    reasonGeneral: string;
    lockedFeatureNote: string;
    proBadge: string;
    passwordLockedHint: string;
    freeVsProTitle: string;
    freeColumnTitle: string;
    proColumnTitle: string;
    freeItems: (maxClasses: number, maxStudents: number) => string[];
    proItems: string[];
    fullFeaturesNote: string;
    contactCta: string;
    continueTrialBtn: string;
    studentsCapHint: (maxStudents: number) => string;
    studentsTrimmedToast: (kept: number, maxStudents: number) => string;
    remainingSlotsHint: (remaining: number, maxStudents: number) => string;
  };
}

const AR_STRINGS: AppStrings = {
  appTitle: 'تحدي الفصل',
  documentTitle: 'تحدي الفصل — منصة المنافسات في الكلاس',
  navAriaLabel: 'التنقل الرئيسي',
  quickNavAriaLabel: 'التنقل السريع',
  tabs: {
    points: 'النقاط',
    standings: 'الترتيب',
    match: 'المسابقة',
    draw: 'العجلة',
    studio: 'الفصول',
  },
  fullscreen: 'ملء الشاشة',
  exitFullscreen: 'تصغير',
  splash: {
    subtitle: 'منصة المنافسات والتقييم التفاعلي داخل الفصل',
    skip: 'تخطي',
  },
  toolbar: {
    ariaLabel: 'أدوات الفصل',
    currentClassLabel: 'الفصل الحالي',
    noClasses: 'لا توجد فصول',
    newClass: 'فصل جديد',
    undo: 'تراجع خطوة',
    timerButton: 'التايمر',
    spotlight: 'نجم اللحظة',
    autoLabelOn: 'تلقائي: مفعّل',
    autoLabelOff: 'تلقائي: متوقف',
    autoSpotlightOn: 'إشعارات التألق التلقائية مفعّلة (انقر للإيقاف)',
    autoSpotlightOff: 'إشعارات التألق التلقائية متوقفة (انقر للتشغيل)',
    mute: 'كتم الصوت',
    unmute: 'تشغيل الصوت',
    lightTheme: 'وضع النهار',
    darkTheme: 'الوضع الداكن',
    colorModeLabel: 'الإضاءة',
    colorModes: {
      dark: 'داكن',
      light: 'فاتح',
    },
    uiStyleLabel: 'تصميم الواجهة',
    uiStyles: {
      broadcast: {
        name: 'استوديو البث',
        desc: 'أشرطة تليفزيونية مائلة وشريط أخبار مباشر',
      },
      classic: {
        name: 'الدفتر الكلاسيكي',
        desc: 'قائمة جانبية ثابتة ومنصة تتويج وجدول درجات رسمي',
      },
      ps5: {
        name: 'واجهة PS5',
        desc: 'بطاقات زجاجية عائمة وشريط تحكم كبسولي',
      },
      command: {
        name: 'منصة القيادة',
        desc: 'شاشة مقسومة بجدول ترتيب مباشر ولوحة رصد سريعة',
      },
    },
    help: 'دليل الاستخدام',
    switchLangLabel: 'تغيير اللغة إلى الإنجليزية',
    switchLangButton: 'EN',
    backupFileButton: 'النسخة الاحتياطية (JSON)',
    backupFileLinked: 'حفظ تلقائي ✓',
    backupSameFolderLinked: 'حفظ تلقائي ✓',
    backupNeedsPermission: 'استكمال الحفظ',
    saveButton: 'حفظ',
    saveButtonTitle: 'حفظ آخر تعديل والنسخة الاحتياطية داخل البرنامج الآن',
    savedButton: 'تم الحفظ',
    commandDockStandings: 'الترتيب المباشر',
    commandDockActivity: 'آخر الأحداث',
    commandDockTotalStudents: 'طالب',
    statementButton: 'كشف حساب',
    statementButtonTitle: 'كشف حساب الطلاب ومخطط تغيّر النقاط',
  },
  activityTimer: {
    title: 'تايمر النشاط المباشر',
    defaultLabel: 'نشاط الفصل',
    labelPlaceholder: 'اسم النشاط (اختياري)...',
    readySubtitle: 'اضغط ابدأ لتشغيل توقيت النشاط',
    runningSubtitle: 'الوقت قيد التشغيل الآن',
    timesUp: 'انتهى الوقت!',
    start: 'ابدأ التايمر',
    pause: 'إيقاف مؤقت',
    reset: 'إعادة',
    dockCorner: 'تصغير في الزاوية',
    expandFullscreen: 'تكبير على الشاشة',
    switchCorner: 'تبديل الزاوية',
    compactPanel: 'تصغير الشريط',
    expandPanel: 'توسيع المؤقت',
  },
  categories: {
    concentration: 'التركيز',
    commitment: 'الالتزام',
    oralExam: 'الشفوي',
    behavior: 'السلوك',
    competitionPoints: 'المسابقات',
  },
  pointsBoard: {
    pickClassTitle: 'أهلاً بك! أنشئ فصلك الأول للبدء',
    emptySubtitle: 'البرنامج يبدأ فارغاً تماماً — أضف فصلاً وطلابك أو استعد نسخة احتياطية محفوظة.',
    demoClass: 'فصل تجريبي جاهز',
    newClass: 'إنشاء فصل جديد',
    importBackup: 'استعادة نسخة احتياطية',
    restoreDeletedHint: (n) => `لديك ${n} فصل في سلة المحذوفات يمكنك استعادتها بضغطة واحدة`,
    openTrashBtn: 'استعادة الفصول المحذوفة',
    searchPlaceholder: 'ابحث عن طالب...',
    interactiveView: 'تفاعلي',
    tableView: 'جدول',
    addStudents: 'إضافة طلاب',
    noStudents: 'لا يوجد طلاب بعد.',
    overtakeLeader: (name) => `متصدر جديد! ${name} انتزع الصدارة!`,
    overtakeClimb: (name, passed, rank) =>
      `تقدّم رائع! ${name} تجاوز ${passed || 'منافسه'} وأصبح في المركز #${rank}!`,
    climbedTitle: (diff) => `تقدّم ${diff}`,
    tableStudentCol: 'الطالب',
    tablePointsCol: 'النقاط',
    tableActionsCol: 'تعديل',
    editAria: (name) => `تعديل ${name}`,
    deleteAria: (name) => `حذف ${name}`,
    moveAria: (name) => `نقل ${name} لفصل آخر`,
    dragToMoveAria: (name) => `اسحب ${name} لنقله إلى فصل آخر`,
    moveToClassTitle: (name) => `نقل ${name} إلى:`,
    dropDockTitle: 'أفلت الطالب على الفصل المطلوب للنقل الفوري',
    dropHereAction: (className) => `أفلت للنقل إلى ${className}`,
  },
  standings: {
    emptyTitle: 'لا يوجد طلاب في الترتيب بعد',
    title: 'جدول الفصل',
    studentsCount: (n) => `${n} طالب`,
    sendToMatch: 'إرسال إلى المسابقة',
    progressBannerTitle: 'تحديث الترتيب بعد المسابقة',
    progressDrawTitle: 'نتيجة المسابقة: تعادل',
    progressWinnerLabel: (name, pts) => `الفائز: ${name} (+${pts} نقطة)`,
    beforeRank: (r) => `كان #${r}`,
    afterRank: (r) => `أصبح #${r}`,
    beforePts: (p) => `كان ${p}`,
    afterPts: (p) => `أصبح ${p}`,
    dismissProgress: 'إخفاء الملخص',
  },
  matchArena: {
    needTwoStudents: 'يجب وجود طالبين على الأقل لبدء المسابقة.',
    mode1v1: '1 ضد 1',
    modeTeams: 'فرق',
    quickDraw: 'قرعة سريعة',
    liveTitle: 'المسابقة المباشرة',
    startWithLineups: 'ابدأ المسابقة (التشكيلة)',
    lineupsBadge: 'المشاركون في المسابقة · بث مباشر',
    lineupsTitle: 'تشكيلة المشاركين في المسابقة',
    playersCount: (n) => `${n} طالب`,
    kickoffNow: 'ابدأ المسابقة الآن',
    skipIntro: 'تخطي',
    pause: 'إيقاف مؤقت',
    timer: 'مؤقت',
    resetTimerAria: 'إعادة ضبط المؤقت',
    goalBanner: 'GOAL!',
    goalButton: 'هدف',
    winnerPointsLabel: 'نقاط الفائز:',
    finishMatch: 'إنهاء المسابقة وعرض النتيجة',
    playerOneLabel: 'المتسابق الأول',
    playerTwoLabel: 'المتسابق الثاني',
    defaultPlayer1: 'طالب 1',
    defaultPlayer2: 'طالب 2',
    defaultTeamA: 'فريق A',
    defaultTeamB: 'فريق B',
    pickByWheel: 'اختر بالعجلة',
    wheelDraftHome: 'اختيار الطرف الأول بالعجلة',
    wheelDraftAway: 'اختيار الطرف الثاني بالعجلة',
    spinAgain: 'أعد التدوير',
    confirmPick: 'تأكيد الاختيار',
    winnerBannerKicker: 'نهاية المسابقة · إعلان النتيجة',
    winnerBannerTitle: (name) => `مبارك لـ ${name}!`,
    drawBannerTitle: 'انتهت المسابقة بالتعادل!',
    awardedNotice: (pts) => `تمت إضافة +${pts} نقطة للرصيد`,
    goToStandingsProgress: 'الانتقال للترتيب وعرض التقدّم',
    spinTeamWheel: 'عجلة الفريق',
    spinHomeTeamWheel: 'اختيار مجيب من الفريق الأول بالعجلة',
    spinAwayTeamWheel: 'اختيار مجيب من الفريق الثاني بالعجلة',
    activeAnswerer: 'عليه الدور في الإجابة',
    teamWheelNote: (teamName) => `تدوير العجلة لاختيار طالب من ${teamName} للإجابة عن السؤال`,
    remainingInTeam: (remaining, total) => `متبقي ${remaining} من ${total} في الدور`,
    resetTeamTurns: 'إعادة الدور للجميع',
    matchProgressBreakdownTitle: 'تقدّم النقاط والترتيب بعد الفوز (كان ← أصبح)',
    noPointsChangeDraw: 'انتهت المسابقة بالتعادل — بقيت النقاط كما هي مع تسجيل نقطة التعادل في السجل',
    wasLabel: 'كان',
    nowLabel: 'أصبح',
  },
  randomDraw: {
    noStudents: 'لا يوجد طلاب في هذا الفصل.',
    title: 'عجلة الحظ والاختيار',
    noRepeat: '✓ دون تكرار',
    allowRepeat: 'بالتكرار',
    reset: 'تصفير',
    spinning: 'العجلة تدور...',
    spinButton: 'تدوير العجلة',
    promptTitle: 'أدِر العجلة لاختيار طالب',
    rankAndPoints: (rank, pts) => `المركز #${rank} · ${pts} نقطة`,
    sendSide1: 'للمسابقة (طرف 1)',
    sendSide2: 'للمسابقة (طرف 2)',
    selectedKicker: 'تم اختيار الطالب',
    selectedBadge: 'الاختيار العشوائي',
    selectedSubtitle: 'حان دوره الآن في الفصل!',
    totalPointsLabel: 'نقطة إجمالي',
    closeCard: 'حسناً',
  },
  classesView: {
    title: 'الفصول',
    newClass: 'فصل جديد',
    editCurrent: 'تعديل الحالي',
    empty: 'لا توجد فصول مسجلة.',
    demoClass: 'فصل تجريبي',
    studentsCount: (n) => `${n} طالب`,
    leaderPrefix: (name, pts) => `المتصدر: ${name} (${pts})`,
    open: 'فتح',
    opened: 'مفتوح',
    deleteAria: (name) => `حذف ${name}`,
    importJson: 'استعادة نسخة احتياطية',
    exportJson: 'تنزيل نسخة احتياطية',
    dragHint: 'اسحب أي طالب بالفأرة أو اللمس وأفلته داخل أي فصل آخر لنقله فوراً بكامل نقاطه',
    noStudentsInClass: 'لا يوجد طلاب في هذا الفصل بعد — يمكنك سحب طالب هنا',
    dropHereLabel: (className) => `أفلت هنا لنقل الطالب إلى "${className}"`,
    lockedRosterHint: 'فصل محمي بكلمة مرور — يمكنك سحب وإفلات طلاب هنا لنقلهم إليه',
    movingBadge: (className) => `النقل إلى ${className}`,
    quickMoveLabel: 'نقل إلى...',
    deletedSectionTitle: 'الفصول المحذوفة (محفوظة في النسخة الاحتياطية)',
    deletedCountBadge: (n) => `${n} فصل`,
    deletedAtPrefix: (timeStr) => `حُذف ${timeStr}`,
    restoreClassBtn: 'استعادة الفصل',
    permanentDeleteBtn: 'حذف نهائي',
    confirmPermanentDeleteBtn: 'تأكيد الحذف النهائي',
    deletedHint: 'أي فصل تحذفه يُحفظ تلقائياً في ملف JSON ويمكنك استعادته في أي وقت بكامل طلابه ونقاطهم.',
  },
  ticker: {
    prevAria: 'الخبر السابق',
    nextAria: 'الخبر التالي',
    playAria: 'تشغيل الشريط',
    pauseAria: 'إيقاف الشريط مؤقتاً',
    historyAria: 'سجل الأخبار',
    historyTitle: 'سجل أحداث الفصل',
    clearHistory: 'مسح السجل',
    closeAria: 'إغلاق',
    topRaceTag: 'صراع القمة',
    statsTag: 'أرقام الفصل',
  },
  spotlight: {
    liveBadge: 'إحصائية الفصل',
    dismissAria: 'إخفاء الإشعار',
    nextAria: 'النجم التالي',
    rankLabel: (rank, totalPts) => `المركز #${rank} · الإجمالي ${totalPts} ن`,
    categories: {
      mvp: {
        kicker: 'نجم الفصل',
        subtitle: 'أعلى رصيد نقاط في الفصل حتى الآن',
        statLabel: 'نقطة إجمالي',
      },
      concentration: {
        kicker: 'بطل التركيز',
        subtitle: 'أعلى تركيز وانتباه في الحصة',
        statLabel: 'في التركيز',
      },
      oralExam: {
        kicker: 'نجم الشفوي',
        subtitle: 'أقوى أداء في الأسئلة والشفوي',
        statLabel: 'في الشفوي',
      },
      commitment: {
        kicker: 'نجم الالتزام',
        subtitle: 'أكثر طالب التزاماً ومتابعة',
        statLabel: 'في الالتزام',
      },
      behavior: {
        kicker: 'قدوة السلوك',
        subtitle: 'أعلى رصيد في الالتزام والاحترام داخل الفصل',
        statLabel: 'في السلوك',
      },
    },
  },
  modals: {
    closeAria: 'إغلاق النافذة',
    cancel: 'إلغاء',
    save: 'حفظ',
    createClassTitle: 'إنشاء فصل جديد',
    classNameLabel: 'اسم الفصل',
    classNamePlaceholder: 'مثال: الصف الثاني الإعدادي - المجموعة أ',
    studentsListLabel: 'أسماء الطلاب (كل اسم في سطر)',
    studentCountSuffix: (n) => `${n} طالب`,
    studentsPlaceholder: 'Youssef\nMariam\nOmar\nNour',
    passwordOptionalLabel: 'كلمة مرور للفصل (اختياري)',
    passwordPlaceholder: 'اتركه فارغاً ليُفتح مباشرة',
    createClassSubmit: 'إنشاء الفصل',
    errClassName: 'أدخل اسم الفصل أولاً.',
    errOneStudent: 'أدخل اسم طالب واحداً على الأقل.',
    pickJsonOnCreateLabel: 'اختيار مكان حفظ ملف JSON للنسخ الاحتياطي التلقائي',
    pickJsonOnCreateHint: 'سيُفتح مستعرض الملفات لاختيار مكان حفظ ملف JSON، وبعدها أي تعديل في النقاط أو الطلاب أو الإعدادات سيُحفظ تلقائياً في البرنامج وفي هذا الملف.',
    linkedJsonActiveLabel: (filename) => `ملف الحفظ التلقائي المربوط حالياً: ${filename}`,
    pickNewJsonInsteadLabel: 'اختيار مكان/ملف JSON جديد بدلاً من الملف الحالي',
    exeAutoBackupActive: 'الحفظ التلقائي المباشر لملف JSON في نفس مجلد ملف EXE مفعّل ✓',
    exePickOtherLocationLabel: 'اختيار مكان إضافي آخر لحفظ ملف JSON',
    addStudentsTitle: 'إضافة طالب أو قائمة طلاب',
    addStudentsHint: 'أدخل اسماً واحداً أو ألصق عدة أسماء (كل اسم في سطر)',
    addStudentsPlaceholder: 'Youssef\nNour',
    addSubmit: (n) => `إضافة (${n})`,
    editStudentTitle: 'تعديل اسم الطالب',
    editClassTitle: 'تعديل إعدادات الفصل',
    changePasswordLabel: 'تغيير كلمة المرور (اختياري)',
    keepPasswordPlaceholder: 'اتركه فارغاً للإبقاء عليه كما هو',
    saveChanges: 'حفظ التغييرات',
    unlockClassTitle: (name) => `فتح فصل: ${name}`,
    enterPasswordLabel: 'أدخل كلمة المرور للمتابعة',
    wrongPassword: 'كلمة المرور غير صحيحة، حاول مرة أخرى.',
    unlockButton: 'فتح الفصل',
    helpTitle: 'دليل الاستخدام للسبورة الذكية والأوفلاين',
    helpSections: [
      {
        title: '1. جدول النقاط باللمس',
        body: 'أضف أو اخصم النقاط بلمسة واحدة في التركيز، الالتزام، الشفوي، والسلوك، ومعك زر "تراجع خطوة" لأي نقرة غير مقصودة.',
      },
      {
        title: '2. المسابقة المباشرة بين الطلاب',
        body: 'اختر طالبين أو فريقين وابدأ التنافس بمؤثرات البث المباشر والتشكيلة، وبعد إعلان الفائز ينقلك البرنامج إلى الترتيب لمشاهدة التقدّم (قبل وبعد).',
      },
      {
        title: '3. تايمر النشاط وتخصيص الواجهة',
        body: 'شغّل مؤقت النشاط بملء الشاشة أو في الزاوية، واختر تصميم الواجهة المفضل لديك (استوديو / كلاسيك / PS5 / منصة القيادة) بالوضع الفاتح أو الداكن، ويُحفظ اختيارك في النسخة الاحتياطية.',
      },
      {
        title: '4. عجلة الحظ والحفظ الأوفلاين',
        body: 'تُحفظ جميع تعديلاتك والفصول المحذوفة تلقائياً داخل البرنامج، ويمكنك تنزيل ملف JSON باسمك في أي وقت أو استعادته بضغطة واحدة.',
      },
    ],
  },
  toasts: {
    createdClass: (name) => `تم إنشاء فصل ${name}`,
    createdClassAndLinked: (className, fileName) =>
      `تم إنشاء فصل "${className}" وربطه بملف ${fileName} — أي تعديل سيُحفظ تلقائياً في البرنامج والملف ✓`,
    createdClassAndDownloaded: (className, fileName) =>
      `تم إنشاء فصل "${className}" وتنزيل ${fileName} ✓ (للحفظ المباشر داخل نفس الملف افتح التطبيق في تبويب مستقل)`,
    createdClassPickerCancelled: (className) =>
      `تم إنشاء فصل "${className}" وحفظه داخل البرنامج (يمكنك ربط ملف JSON في أي وقت من زر النسخة الاحتياطية)`,
    createdClassExeSameFolder: (className, fileName) =>
      `تم إنشاء فصل "${className}" وحفظ ${fileName} تلقائياً في نفس مجلد ملف EXE ✓`,
    loadedDemo: 'تم تحميل الفصل التجريبي',
    undone: 'تم التراجع خطوة',
    addedStudents: (n) => `تمت إضافة ${n} طالب`,
    updated: 'تم التحديث',
    deleted: 'تم الحذف',
    matchDraw: 'انتهت المسابقة بالتعادل',
    matchWin: (name, pts) => `مبارك لـ ${name}! (+${pts})`,
    invalidFile: 'صيغة الملف غير صالحة',
    importedClasses: (n) => `تم استيراد ${n} فصول`,
    readFileError: 'تعذر قراءة الملف',
    exported: 'تم تنزيل ملف النسخة الاحتياطية بنجاح',
    backupSaved: 'تم الحفظ تلقائياً داخل البرنامج دون تنزيل ملفات إضافية ✓',
    backupSavedBrowserOnly: 'تم الحفظ تلقائياً داخل البرنامج ✓',
    sameFolderConnected: 'تم ربط ملف الحفظ بنجاح ✓',
    clearedNews: 'تم مسح سجل الأخبار',
    unlockedClass: 'تم فتح الفصل',
    noSpotlightData: 'أضف بعض النقاط أولاً لعرض نجوم الفصل',
    movedStudent: (studentName, className) => `تم نقل ${studentName} إلى فصل ${className}`,
    classMovedToTrash: (name) => `حُذف فصل "${name}" ونُقل إلى سلة الاستعادة في النسخة الاحتياطية`,
    classRestored: (name) => `تمت استعادة فصل "${name}" بكامل طلابه ونقاطهم ✓`,
    classDeletedForever: 'تم الحذف النهائي من الأرشيف',
    unlinkedDiskFile: 'تم إلغاء ربط الملف الخارجي — الحفظ مستمر داخل البرنامج',
    firstClassBackupCreated: 'تم إنشاء الفصل وتنزيل ملف ClassArena_Backup.json تلقائياً ✓',
  },
  backupCenter: {
    title: 'النسخة الاحتياطية والحفظ التلقائي',
    statusSameFolder: 'الحفظ التلقائي والنسخة الاحتياطية يعملان ✓',
    statusHandle: 'الحفظ التلقائي المباشر في ملف JSON مفعّل ✓',
    statusNeedsPermission: 'اضغط لتأكيد حفظ الملف على الجهاز',
    statusBrowserOnly: 'جميع بياناتك واختيار الواجهة محفوظة تلقائياً داخل البرنامج',
    fileLabel: 'اسم ملف التصدير الحالي:',
    fileNameInputLabel: 'اسم ملف JSON عند التنزيل',
    fileNamePlaceholder: 'ClassArena_Backup',
    lastSyncLabel: 'آخر حفظ:',
    notSyncedYet: 'محفوظ تلقائياً',
    sameFolderDesc: 'التغييرات، واختيار الواجهة، والفصول المحذوفة تُحفظ تلقائياً في ملف JSON على جهازك مع كل تعديل.',
    browserOnlyDesc: 'تُحفظ جميع التغييرات وتصميم الواجهة والفصول المحذوفة تلقائياً داخل البرنامج. ويمكنك ربط ملف JSON مباشر على جهازك أو تنزيله في أي وقت.',
    iframeHint: 'التطبيق يعمل داخل إطار مضمّن، لذلك قد يمنع المتصفح اختيار مكان الحفظ المباشر على القرص. افتحه في تبويب مستقل ليتم الحفظ التلقائي المباشر داخل نفس ملف JSON.',
    openStandaloneBtn: 'فتح في تبويب مستقل لربط ملف JSON مباشر',
    pickFolderBtn: 'ربط ملف JSON على الجهاز للحفظ المباشر',
    resumePermissionBtn: 'تأكيد الحفظ الآن',
    unlinkDiskHandleBtn: 'إلغاء ربط الملف الخارجي والاعتماد على الحفظ الداخلي',
    saveNowBtn: 'حفظ الآن',
    exportJsonBtn: 'تنزيل ملف JSON',
    importJsonBtn: 'استعادة من ملف JSON',
    firstClassBannerTitle: 'تم إنشاء الفصل الأول — اختر اسم ومكان حفظ النسخة الاحتياطية JSON',
    firstClassBannerDesc:
      'حدّد اسم ملف الـ JSON أدناه ثم اضغط زر الحفظ لاختيار مكان الملف على جهازك. يتم حفظ جميع التعديلات تلقائياً داخل البرنامج دائماً.',
    fileProtocolHint:
      'ملحوظة عند فتح ملف HTML مباشرة (file://): المتصفح يمنع الكتابة الصامتة في المجلدات لأسباب أمنية؛ عند الضغط على تنزيل ملف JSON سيظهر لك اختيار مكان الحفظ إذا كان مفعّلاً في إعدادات التنزيل بالمتصفح (اسألني أين أحفظ كل ملف)، أو استخدم نسخة EXE للحفظ التلقائي المباشر في نفس المجلد.',
    saveBackupNowPickBtn: 'اختيار المكان وحفظ ملف JSON الآن',
  },
  statement: {
    title: 'كشف حساب الطالب وسجل النقاط',
    subtitle: 'مراجعة تفصيلية لكل زيادة أو خصم في نقاط أي طالب مع مخطط تطور الرصيد',
    searchPlaceholder: 'ابحث عن طالب...',
    studentsHeading: (count) => `الطلاب (${count})`,
    noStudents: 'لا يوجد طلاب في هذا الفصل بعد.',
    pickStudentPrompt: 'اختر طالباً من القائمة لعرض كشف حسابه ومخطط نقاطه',
    totalPointsLabel: 'الرصيد الحالي',
    rankLabel: (rank) => `المركز #${rank}`,
    eventsCountLabel: (n) => `${n} حركة مسجلة`,
    chartTitle: 'مخطط تطوّر النقاط عبر الحصص',
    chartSubtitle: 'اضغط أو مرّر على أي نقطة في المخطط لمعرفة سبب التغيير وتوقيته',
    historyTableTitle: 'السجل الكامل لحركات النقاط',
    colDate: 'التاريخ والوقت',
    colReason: 'السبب / المصدر',
    colCategory: 'البند',
    colBeforeAfter: 'قبل ← بعد',
    colDelta: 'التغيير',
    baselineNote: 'رصيد ابتدائي مسجّل قبل تفعيل السجل التفصيلي',
    manualPlusNote: (cat) => `إضافة نقاط في ${cat}`,
    manualMinusNote: (cat) => `خصم نقاط في ${cat}`,
    drawBonusNote: (cat) => `مكافأة عجلة الحظ (${cat})`,
    noHistoryYet: 'لا توجد حركات مسجّلة لهذا الطالب حتى الآن.',
    categoriesBreakdown: 'توزيع النقاط حسب البنود',
    summaryGain: 'إجمالي المضاف',
    summaryLoss: 'إجمالي المخصوم',
    summaryNet: 'صافي الرصيد',
    tooltipBalance: (before, after) => `كان ${before} ← أصبح ${after}`,
    matchesRecord: (w, d, l) => `فوز ${w} · تعادل ${d} · خسارة ${l}`,
    clickNodeHint: 'حرّك المؤشر أو اضغط على النقاط لاستعراض تفاصيل الحركة',
  },
  footer: {
    producedBy: 'PPT',
    facebookLabel: 'فيسبوك',
    whatsappLabel: 'واتساب',
  },
  auth: {
    checkingSession: 'جاري التحقق من الحساب...',
    loginTitle: 'تسجيل دخول المعلم',
    loginSubtitle: 'أدخل بيانات حسابك المفعّل للوصول لمنصة تحدي الفصل',
    usernameLabel: 'اسم المستخدم',
    usernamePlaceholder: 'مثال: ahmed_teacher',
    passwordLabel: 'كلمة المرور',
    passwordPlaceholder: '••••••••',
    signInButton: 'دخول للمنصة',
    signingIn: 'جاري الدخول...',
    showPasswordAria: 'إظهار كلمة المرور',
    hidePasswordAria: 'إخفاء كلمة المرور',
    errRequired: 'أدخل اسم المستخدم وكلمة المرور أولاً.',
    errInvalidCredentials: 'اسم المستخدم أو كلمة المرور غير صحيحة.',
    errAccountExpired: 'انتهت صلاحية هذا الحساب. تواصل مع الإدارة لتجديد الاشتراك.',
    errAccountSuspended: 'تم إيقاف هذا الحساب مؤقتاً من الإدارة.',
    errNetwork: 'تعذر الاتصال بالسيرفر حالياً، حاول مرة أخرى.',
    supportHint: 'للحصول على حساب أو تجديد الاشتراك تواصل مع إدارة PPT:',
    daysLeft: (days) => (days === 1 ? 'متبقي يوم' : `متبقي ${days} يوم`),
    expiresToday: 'ينتهي اليوم',
    offlineBadge: 'نسخة أوفلاين',
    logoutButton: 'خروج',
    sessionExpiredTitle: 'انتهت مدة الصلاحية',
    sessionExpiredMessage: 'انتهت فترة تشغيل هذا الحساب. يرجى التواصل مع الإدارة لتجديد الاشتراك.',
    offlineTamperedTitle: 'نسخة غير صالحة أو معدّلة',
    offlineTamperedMessage: 'تم نقل الكود أو التلاعب بالملف. هذه النسخة تعمل فقط من الملف الأصلي المشفر وعلى الجهاز المفعّل عليه.',
    backToLogin: 'العودة لتسجيل الدخول',
  },
  trial: {
    badgeLabel: 'نسخة مجانية مقيدة',
    bannerSummary: (maxClasses, maxStudents) =>
      `حدود المجاني: ${maxClasses} فصل · ${maxStudents} طلاب · المسابقة، كشف الحساب، الواجهات، المؤقت و JSON مقفولين`,
    upgradeButton: 'اشترك لفتح الكل',
    freeTrialCardTitle: 'تجربة مجانية محدودة',
    freeTrialCardDesc: (durationLabel, maxClasses, maxStudents) =>
      `جرب الأساسيات لمدة ${durationLabel} (${maxClasses} فصل · ${maxStudents} طلاب) — المسابقات وكشف الحساب والواجهات و JSON للمشتركين فقط`,
    startFreeTrialBtn: 'ابدأ التجربة المجانية',
    startingFreeTrial: 'جاري تجهيز التجربة...',
    errTrialUnavailable: 'التجربة المجانية غير متاحة حالياً.',
    modalTitle: 'ميزة خاصة بالمشتركين (النسخة الكاملة)',
    reasonClasses: (maxClasses) =>
      `وصلت للحد الأقصى للنسخة المجانية (${maxClasses} ${maxClasses === 1 ? 'فصل واحد' : 'فصول'}).`,
    reasonStudents: (maxStudents) =>
      `وصلت للحد الأقصى للطلاب في النسخة المجانية (${maxStudents} طلاب في الفصل).`,
    reasonBackup: 'النسخ الاحتياطي التلقائي وتصدير/استيراد JSON متاحان فقط للمشتركين.',
    reasonMatch: 'وضع المسابقة المباشرة وتحدي الفريقين والعجلة التفاعلية للمباراة متاح فقط للمشتركين.',
    reasonStatement: 'كشف حساب الطالب والمخطط البياني وسجل النقاط التفصيلي متاح فقط للمشتركين.',
    reasonTimer: 'مؤقت النشاط المباشر بوضع الشاشة الكاملة متاح فقط للمشتركين.',
    reasonSpotlight: 'بطاقات التكريم الإذاعي والأضواء التلقائية (Spotlight) متاحة فقط للمشتركين.',
    reasonThemes: 'تغيير تصميم الواجهة الاحترافي (PS5 Horizon / Classic / Command) متاح فقط للمشتركين.',
    reasonPassword: 'حماية الفصول بكلمة مرور خاصة متاح فقط للمشتركين.',
    reasonGeneral: 'أنت تستخدم حالياً النسخة المجانية المقيدة من منصة تحدي الفصل.',
    lockedFeatureNote: 'النسخة المجانية مخصصة لتجربة لوحة النقاط الأساسية فقط — اشترك لفتح كافة المميزات.',
    proBadge: 'للمشتركين',
    passwordLockedHint: 'حماية الفصل بكلمة مرور متاحة في النسخة الكاملة فقط',
    freeVsProTitle: 'الفرق بين النسخة المجانية واشتراك النسخة الكاملة',
    freeColumnTitle: 'المجاني (الحالي)',
    proColumnTitle: 'المشتركين (النسخة الكاملة)',
    freeItems: (maxClasses, maxStudents) => [
      `${maxClasses} فصل فقط وبحد أقصى ${maxStudents} طلاب`,
      'منح وخصم النقاط الأساسية والترتيب',
      'العجلة العشوائية الأساسية فقط',
      'واجهة واحدة افتراضية بدون تخصيص',
    ],
    proItems: [
      'فصول وطلاب بلا حدود + نقل بين الفصول',
      'المسابقة المباشرة (فردي / فريقين) + عجلة الفريقين',
      'كشف حساب الطالب + المخطط البياني الكامل',
      '4 واجهات احترافية (PS5 / Classic / Command / TV)',
      'مؤقت النشاط + التكريم التلقائي Spotlight',
      'حماية الفصول بكلمة مرور + حفظ تلقائي JSON + EXE محمي',
    ],
    fullFeaturesNote: 'اشترك الآن للحصول على حساب أو نسخة EXE/HTML مشفرة بكافة الصلاحيات بدون أي قيود.',
    contactCta: 'للاشتراك وتفعيل النسخة الكاملة تواصل مع إدارة PPT:',
    continueTrialBtn: 'متابعة بالمجاني',
    studentsCapHint: (maxStudents) => `حد النسخة المجانية: ${maxStudents} طلاب كحد أقصى`,
    studentsTrimmedToast: (kept, maxStudents) =>
      `تمت إضافة ${kept} طالب فقط لأن حد النسخة المجانية هو ${maxStudents} طلاب.`,
    remainingSlotsHint: (remaining, maxStudents) =>
      `متاح إضافة ${remaining} طالب فقط من أصل ${maxStudents} في المجاني`,
  },
};

const EN_STRINGS: AppStrings = {
  appTitle: 'Class Arena',
  documentTitle: 'Class Arena — Classroom Competition Platform',
  navAriaLabel: 'Main Navigation',
  quickNavAriaLabel: 'Quick Navigation',
  tabs: {
    points: 'Points',
    standings: 'Standings',
    match: 'Challenge',
    draw: 'Wheel',
    studio: 'Classes',
  },
  fullscreen: 'Fullscreen',
  exitFullscreen: 'Exit Fullscreen',
  splash: {
    subtitle: 'Interactive Classroom Challenges & Live Scoreboard',
    skip: 'Skip',
  },
  toolbar: {
    ariaLabel: 'Class Controls',
    currentClassLabel: 'Current Class',
    noClasses: 'No classes',
    newClass: 'New Class',
    undo: 'Undo',
    timerButton: 'Timer',
    spotlight: 'Spotlight',
    autoLabelOn: 'Auto: ON',
    autoLabelOff: 'Auto: OFF',
    autoSpotlightOn: 'Auto Spotlight is ON (click to disable)',
    autoSpotlightOff: 'Auto Spotlight is OFF (click to enable)',
    mute: 'Mute Sound',
    unmute: 'Unmute Sound',
    lightTheme: 'Daylight Mode',
    darkTheme: 'Dark Mode',
    colorModeLabel: 'Appearance',
    colorModes: {
      dark: 'Dark',
      light: 'Light',
    },
    uiStyleLabel: 'Interface Layout',
    uiStyles: {
      broadcast: {
        name: 'Broadcast Studio',
        desc: 'Slanted TV broadcast chyrons & live news strip',
      },
      classic: {
        name: 'Classic Ledger',
        desc: 'Side navigation rail, podium stage & structured ledger',
      },
      ps5: {
        name: 'PS5 Horizon',
        desc: 'Floating pill console dock & frosted spatial cards',
      },
      command: {
        name: 'Command Split',
        desc: 'Compact dual-pane grading deck with live standings dock',
      },
    },
    help: 'User Guide',
    switchLangLabel: 'Switch language to Arabic',
    switchLangButton: 'عربي',
    backupFileButton: 'JSON Backup',
    backupFileLinked: 'Auto-Saved ✓',
    backupSameFolderLinked: 'Auto-Saved ✓',
    backupNeedsPermission: 'Confirm Save',
    saveButton: 'Save',
    saveButtonTitle: 'Save workspace changes inside the app now',
    savedButton: 'Saved',
    commandDockStandings: 'Live Standings',
    commandDockActivity: 'Recent Events',
    commandDockTotalStudents: 'students',
    statementButton: 'Statement',
    statementButtonTitle: 'Open student account statement & points history chart',
  },
  activityTimer: {
    title: 'Live Activity Timer',
    defaultLabel: 'Class Activity',
    labelPlaceholder: 'Activity title (optional)...',
    readySubtitle: 'Press start to begin the countdown',
    runningSubtitle: 'Countdown running live',
    timesUp: 'TIME UP!',
    start: 'Start Timer',
    pause: 'Pause',
    reset: 'Reset',
    dockCorner: 'Dock to Corner',
    expandFullscreen: 'Expand Fullscreen',
    switchCorner: 'Switch Corner',
    compactPanel: 'Minimize Bar',
    expandPanel: 'Expand Timer',
  },
  categories: {
    concentration: 'Focus',
    commitment: 'Commitment',
    oralExam: 'Oral',
    behavior: 'Behavior',
    competitionPoints: 'Challenges',
  },
  pointsBoard: {
    pickClassTitle: 'Welcome! Create your first class',
    emptySubtitle: 'Fresh empty workspace — create a class and add your students, or restore a saved backup.',
    demoClass: 'Load Sample Class',
    newClass: 'Create New Class',
    importBackup: 'Restore Backup',
    restoreDeletedHint: (n) => `${n} deleted class(es) saved in your backup can be restored in one tap`,
    openTrashBtn: 'Restore Deleted Classes',
    searchPlaceholder: 'Search student...',
    interactiveView: 'Interactive',
    tableView: 'Table',
    addStudents: 'Add Students',
    noStudents: 'No students yet.',
    overtakeLeader: (name) => `New Leader! ${name} takes #1!`,
    overtakeClimb: (name, passed, rank) =>
      `Big climb! ${name} passed ${passed || 'rival'} to reach #${rank}!`,
    climbedTitle: (diff) => `Up ${diff}`,
    tableStudentCol: 'Student',
    tablePointsCol: 'Points',
    tableActionsCol: 'Actions',
    editAria: (name) => `Edit ${name}`,
    deleteAria: (name) => `Delete ${name}`,
    moveAria: (name) => `Move ${name} to another class`,
    dragToMoveAria: (name) => `Drag ${name} to transfer to another class`,
    moveToClassTitle: (name) => `Move ${name} to:`,
    dropDockTitle: 'Drop student onto a class below to transfer',
    dropHereAction: (className) => `Drop to move to ${className}`,
  },
  standings: {
    emptyTitle: 'No students in the standings yet',
    title: 'Class Table',
    studentsCount: (n) => `${n} students`,
    sendToMatch: 'Send to Challenge',
    progressBannerTitle: 'Standings Impact Summary',
    progressDrawTitle: 'Challenge Ended in a Draw',
    progressWinnerLabel: (name, pts) => `Winner: ${name} (+${pts} pts)`,
    beforeRank: (r) => `Was #${r}`,
    afterRank: (r) => `Now #${r}`,
    beforePts: (p) => `Was ${p}`,
    afterPts: (p) => `Now ${p}`,
    dismissProgress: 'Hide Summary',
  },
  matchArena: {
    needTwoStudents: 'You need at least 2 students to start a challenge.',
    mode1v1: '1 vs 1',
    modeTeams: 'Teams',
    quickDraw: 'Quick Draw',
    liveTitle: 'Live Class Challenge',
    startWithLineups: 'Start Challenge (Teams)',
    lineupsBadge: 'CHALLENGE TEAMS · LIVE',
    lineupsTitle: 'Competing Student Lineups',
    playersCount: (n) => `${n} students`,
    kickoffNow: 'Start Challenge Now',
    skipIntro: 'Skip',
    pause: 'Pause',
    timer: 'Timer',
    resetTimerAria: 'Reset Timer',
    goalBanner: 'GOAL!',
    goalButton: 'Goal',
    winnerPointsLabel: 'Winner Pts:',
    finishMatch: 'Finish & Show Results',
    playerOneLabel: 'Competitor 1',
    playerTwoLabel: 'Competitor 2',
    defaultPlayer1: 'Student 1',
    defaultPlayer2: 'Student 2',
    defaultTeamA: 'Team A',
    defaultTeamB: 'Team B',
    pickByWheel: 'Spin Pick',
    wheelDraftHome: 'Spin Draw: Side 1',
    wheelDraftAway: 'Spin Draw: Side 2',
    spinAgain: 'Spin Again',
    confirmPick: 'Confirm Pick',
    winnerBannerKicker: 'CHALLENGE COMPLETE · OFFICIAL RESULT',
    winnerBannerTitle: (name) => `${name} Wins!`,
    drawBannerTitle: 'Challenge Ended in a Draw!',
    awardedNotice: (pts) => `+${pts} bonus points awarded`,
    goToStandingsProgress: 'View Standings Progress',
    spinTeamWheel: 'Team Wheel',
    spinHomeTeamWheel: 'Spin Home Team Wheel',
    spinAwayTeamWheel: 'Spin Away Team Wheel',
    activeAnswerer: 'Answering Now',
    teamWheelNote: (teamName) => `Spin to pick a student from ${teamName} to answer the question`,
    remainingInTeam: (remaining, total) => `${remaining} of ${total} left in rotation`,
    resetTeamTurns: 'Reset Turns',
    matchProgressBreakdownTitle: 'Points & Rank Progression (Before → After)',
    noPointsChangeDraw: 'Match ended in a draw — points stayed unchanged',
    wasLabel: 'Was',
    nowLabel: 'Now',
  },
  randomDraw: {
    noStudents: 'No students in this class.',
    title: 'Spin Wheel Draw',
    noRepeat: '✓ No Repeat',
    allowRepeat: 'Allow Repeat',
    reset: 'Reset',
    spinning: 'Spinning...',
    spinButton: 'Spin Wheel',
    promptTitle: 'Spin the wheel to pick a student',
    rankAndPoints: (rank, pts) => `Rank #${rank} · ${pts} pts`,
    sendSide1: 'To Challenge (Side 1)',
    sendSide2: 'To Challenge (Side 2)',
    selectedKicker: 'SELECTED STUDENT',
    selectedBadge: 'RANDOM DRAW',
    selectedSubtitle: 'Up next in class right now!',
    totalPointsLabel: 'Total Pts',
    closeCard: 'Done',
  },
  classesView: {
    title: 'Classes',
    newClass: 'New Class',
    editCurrent: 'Edit Current',
    empty: 'No saved classes.',
    demoClass: 'Demo Class',
    studentsCount: (n) => `${n} students`,
    leaderPrefix: (name, pts) => `Leader: ${name} (${pts})`,
    open: 'Open',
    opened: 'Active',
    deleteAria: (name) => `Delete ${name}`,
    importJson: 'Restore Backup',
    exportJson: 'Download Backup',
    dragHint: 'Drag and drop any student card onto another class to transfer them instantly with all their points',
    noStudentsInClass: 'No students in this class yet — drop a student here',
    dropHereLabel: (className) => `Drop here to move student into "${className}"`,
    lockedRosterHint: 'Password-protected class — drop students here to transfer them in',
    movingBadge: (className) => `Move to ${className}`,
    quickMoveLabel: 'Move to...',
    deletedSectionTitle: 'Deleted Classes (Saved in JSON Backup)',
    deletedCountBadge: (n) => `${n} archived`,
    deletedAtPrefix: (timeStr) => `Deleted ${timeStr}`,
    restoreClassBtn: 'Restore Class',
    permanentDeleteBtn: 'Delete Forever',
    confirmPermanentDeleteBtn: 'Confirm Permanent Delete',
    deletedHint: 'Any deleted class stays preserved inside your JSON backup so you can restore all its students and scores anytime.',
  },
  ticker: {
    prevAria: 'Previous Headline',
    nextAria: 'Next Headline',
    playAria: 'Play Ticker',
    pauseAria: 'Pause Ticker',
    historyAria: 'News History',
    historyTitle: 'Class Event Log',
    clearHistory: 'Clear Log',
    closeAria: 'Close',
    topRaceTag: 'Title Race',
    statsTag: 'Class Stats',
  },
  spotlight: {
    liveBadge: 'CLASS SPOTLIGHT',
    dismissAria: 'Dismiss Spotlight',
    nextAria: 'Next Spotlight',
    rankLabel: (rank, totalPts) => `Rank #${rank} · Total ${totalPts} pts`,
    categories: {
      mvp: {
        kicker: 'CLASS MVP',
        subtitle: 'Highest total points in class right now',
        statLabel: 'Total Pts',
      },
      concentration: {
        kicker: 'FOCUS LEADER',
        subtitle: 'Top concentration score in class',
        statLabel: 'Focus Pts',
      },
      oralExam: {
        kicker: 'ORAL EXAM ACE',
        subtitle: 'Top performer in oral questions',
        statLabel: 'Oral Pts',
      },
      commitment: {
        kicker: 'COMMITMENT STAR',
        subtitle: 'Most consistent & committed student',
        statLabel: 'Commitment Pts',
      },
      behavior: {
        kicker: 'BEHAVIOR STAR',
        subtitle: 'Best classroom conduct & respect',
        statLabel: 'Behavior Pts',
      },
    },
  },
  modals: {
    closeAria: 'Close modal',
    cancel: 'Cancel',
    save: 'Save',
    createClassTitle: 'Create New Class',
    classNameLabel: 'Class Name',
    classNamePlaceholder: 'e.g. Grade 8 - Group A',
    studentsListLabel: 'Student Names (one per line)',
    studentCountSuffix: (n) => `${n} students`,
    studentsPlaceholder: 'Youssef\nMariam\nOmar\nNour',
    passwordOptionalLabel: 'Class Password (Optional)',
    passwordPlaceholder: 'Leave empty for open access',
    createClassSubmit: 'Create Class',
    errClassName: 'Please enter a class name.',
    errOneStudent: 'Please add at least one student name.',
    pickJsonOnCreateLabel: 'Choose a JSON file location for automatic live backup',
    pickJsonOnCreateHint: 'A save dialog will open so you can pick where to store your JSON file. Every future edit auto-saves in the app and directly in that file.',
    linkedJsonActiveLabel: (filename) => `Currently linked auto-backup file: ${filename}`,
    pickNewJsonInsteadLabel: 'Choose a different JSON file location instead',
    exeAutoBackupActive: 'Direct JSON auto-backup in the same folder as the EXE is active ✓',
    exePickOtherLocationLabel: 'Also choose another custom JSON location',
    addStudentsTitle: 'Add Student or List',
    addStudentsHint: 'Type one name or paste multiple lines',
    addStudentsPlaceholder: 'Youssef\nNour',
    addSubmit: (n) => `Add (${n})`,
    editStudentTitle: 'Edit Student Name',
    editClassTitle: 'Edit Class Settings',
    changePasswordLabel: 'Change Password (Optional)',
    keepPasswordPlaceholder: 'Leave empty to keep current',
    saveChanges: 'Save Changes',
    unlockClassTitle: (name) => `Unlock Class: ${name}`,
    enterPasswordLabel: 'Enter password to continue',
    wrongPassword: 'Incorrect password.',
    unlockButton: 'Unlock',
    helpTitle: 'Smart Board & Offline Classroom Guide',
    helpSections: [
      {
        title: '1. Touch Points Board',
        body: 'Award or deduct points with one tap across Focus, Commitment, Oral, and Behavior, with instant Undo for any accidental tap.',
      },
      {
        title: '2. Live Class Challenge',
        body: 'Compete 1v1 or in teams with TV-style lineups and goal transitions, then inspect before/after rank progression on Standings.',
      },
      {
        title: '3. Interface Layouts & Light/Dark Modes',
        body: 'Switch between Broadcast Studio, Classic Ledger, PS5 Horizon, and Command Split — each supporting Light and Dark modes, automatically saved inside your backup.',
      },
      {
        title: '4. Offline Auto-Save & JSON Backup',
        body: 'Your classes, deleted-class archive, and interface preferences are auto-saved inside the app. Export a named JSON file anytime or restore it in one tap.',
      },
    ],
  },
  toasts: {
    createdClass: (name) => `Created ${name}`,
    createdClassAndLinked: (className, fileName) =>
      `Created "${className}" & linked to ${fileName} — edits auto-save in app & JSON ✓`,
    createdClassAndDownloaded: (className, fileName) =>
      `Created "${className}" & downloaded ${fileName} ✓ (open in a standalone tab for live in-place JSON saving)`,
    createdClassPickerCancelled: (className) =>
      `Created "${className}" & saved inside app (you can link a JSON file anytime from the toolbar)`,
    createdClassExeSameFolder: (className, fileName) =>
      `Created "${className}" & auto-saved ${fileName} next to the EXE ✓`,
    loadedDemo: 'Demo class loaded',
    undone: 'Action undone',
    addedStudents: (n) => `Added ${n} students`,
    updated: 'Updated',
    deleted: 'Deleted',
    matchDraw: 'Challenge ended in a draw',
    matchWin: (name, pts) => `${name} wins! (+${pts})`,
    invalidFile: 'Invalid file format',
    importedClasses: (n) => `Imported ${n} classes`,
    readFileError: 'Could not read file',
    exported: 'JSON backup downloaded successfully',
    backupSaved: 'Saved automatically inside the app ✓',
    backupSavedBrowserOnly: 'Saved automatically inside the app ✓',
    sameFolderConnected: 'Backup file linked successfully ✓',
    clearedNews: 'News log cleared',
    unlockedClass: 'Class unlocked',
    noSpotlightData: 'Award some points first to spotlight top performers',
    movedStudent: (studentName, className) => `Moved ${studentName} to ${className}`,
    classMovedToTrash: (name) => `Class "${name}" moved to Recoverable Archive in JSON`,
    classRestored: (name) => `Restored "${name}" with all students & points ✓`,
    classDeletedForever: 'Permanently removed from archive',
    unlinkedDiskFile: 'Unlinked external file — auto-saving inside the app',
    firstClassBackupCreated: 'Class created & ClassArena_Backup.json saved automatically ✓',
  },
  backupCenter: {
    title: 'Backup & Auto-Save',
    statusSameFolder: 'Automatic backup active ✓',
    statusHandle: 'Direct JSON file backup active ✓',
    statusNeedsPermission: 'Click once to confirm disk save',
    statusBrowserOnly: 'Your classes & interface choices are auto-saved locally',
    fileLabel: 'Export file name:',
    fileNameInputLabel: 'JSON download filename',
    fileNamePlaceholder: 'ClassArena_Backup',
    lastSyncLabel: 'Last saved:',
    notSyncedYet: 'Saved automatically',
    sameFolderDesc: 'All changes, interface preferences, and deleted classes auto-save directly to your JSON file on every edit.',
    browserOnlyDesc: 'All edits, deleted classes, and UI preferences auto-save inside the app. Link a JSON file directly on your device or download an updated copy anytime.',
    iframeHint: 'This app is inside an embedded frame, which restricts direct file handles in browsers. Open in a standalone tab to enable live in-place JSON saving.',
    openStandaloneBtn: 'Open in new tab for direct JSON auto-save',
    pickFolderBtn: 'Link JSON File Directly',
    resumePermissionBtn: 'Confirm Save Now',
    unlinkDiskHandleBtn: 'Unlink External File (Use App Auto-Save)',
    saveNowBtn: 'Save Now',
    exportJsonBtn: 'Download JSON',
    importJsonBtn: 'Restore JSON File',
    firstClassBannerTitle: 'First Class Created — Save Your JSON Backup',
    firstClassBannerDesc:
      'Confirm the JSON filename below and save your backup file to your device. All changes stay auto-saved inside the app.',
    fileProtocolHint:
      'Note on direct file:// HTML mode: Browsers block silent background writes to arbitrary folders on file://. Clicking Download JSON lets you pick the location if "Ask where to save each file" is enabled in browser Downloads settings (or use the Protected EXE edition for automatic same-folder JSON backups).',
    saveBackupNowPickBtn: 'Choose Location & Save JSON Now',
  },
  statement: {
    title: 'Student Points Statement',
    subtitle: 'Full audit trail of every addition or deduction with a visual progression chart',
    searchPlaceholder: 'Search student...',
    studentsHeading: (count) => `Students (${count})`,
    noStudents: 'No students in this class yet.',
    pickStudentPrompt: 'Select a student from the list to inspect their points chart & ledger',
    totalPointsLabel: 'Current Balance',
    rankLabel: (rank) => `Rank #${rank}`,
    eventsCountLabel: (n) => `${n} logged transactions`,
    chartTitle: 'Cumulative Points Progression',
    chartSubtitle: 'Hover or tap any node on the chart to inspect that exact change',
    historyTableTitle: 'Complete Points Transaction Ledger',
    colDate: 'Date & Time',
    colReason: 'Reason / Source',
    colCategory: 'Category',
    colBeforeAfter: 'Before → After',
    colDelta: 'Delta',
    baselineNote: 'Starting balance recorded prior to detailed ledger',
    manualPlusNote: (cat) => `Added points in ${cat}`,
    manualMinusNote: (cat) => `Deducted points in ${cat}`,
    drawBonusNote: (cat) => `Spin Wheel reward (${cat})`,
    noHistoryYet: 'No transactions recorded for this student yet.',
    categoriesBreakdown: 'Points Breakdown by Category',
    summaryGain: 'Total Added',
    summaryLoss: 'Total Deducted',
    summaryNet: 'Net Balance',
    tooltipBalance: (before, after) => `Was ${before} → Now ${after}`,
    matchesRecord: (w, d, l) => `${w}W · ${d}D · ${l}L`,
    clickNodeHint: 'Hover or tap chart points to inspect transaction details',
  },
  footer: {
    producedBy: 'PPT',
    facebookLabel: 'Facebook',
    whatsappLabel: 'WhatsApp',
  },
  auth: {
    checkingSession: 'Verifying account...',
    loginTitle: 'Teacher Sign In',
    loginSubtitle: 'Enter your assigned teacher credentials to unlock Class Arena',
    usernameLabel: 'Username',
    usernamePlaceholder: 'e.g. ahmed_teacher',
    passwordLabel: 'Password',
    passwordPlaceholder: '••••••••',
    signInButton: 'Sign In',
    signingIn: 'Signing in...',
    showPasswordAria: 'Show password',
    hidePasswordAria: 'Hide password',
    errRequired: 'Please enter both username and password.',
    errInvalidCredentials: 'Invalid username or password.',
    errAccountExpired: 'This account has expired. Contact administration to renew.',
    errAccountSuspended: 'This account has been suspended by administration.',
    errNetwork: 'Could not reach server. Please try again.',
    supportHint: 'Need an account or renewal? Contact PPT Administration:',
    daysLeft: (days) => `${days}d left`,
    expiresToday: 'Expires today',
    offlineBadge: 'Offline Edition',
    logoutButton: 'Sign Out',
    sessionExpiredTitle: 'Access Period Ended',
    sessionExpiredMessage: 'Your license duration has expired. Please contact PPT Administration to renew.',
    offlineTamperedTitle: 'Invalid or Tampered Bundle',
    offlineTamperedMessage: 'Code extraction or file tampering detected. Launch only from the original encrypted offline file on the authorized device.',
    backToLogin: 'Back to Sign In',
  },
  trial: {
    badgeLabel: 'Restricted Free Trial',
    bannerSummary: (maxClasses, maxStudents) =>
      `Free limits: ${maxClasses} class · ${maxStudents} students · Match Arena, Statement, Layouts, Timer & JSON locked`,
    upgradeButton: 'Unlock Pro Version',
    freeTrialCardTitle: 'Limited Free Trial',
    freeTrialCardDesc: (durationLabel, maxClasses, maxStudents) =>
      `Try core points board for ${durationLabel} (${maxClasses} class · ${maxStudents} students) — Challenges, Charts, Layouts & JSON are Pro-only`,
    startFreeTrialBtn: 'Start Free Trial',
    startingFreeTrial: 'Starting trial...',
    errTrialUnavailable: 'Free trial is currently disabled.',
    modalTitle: 'Subscriber-Only Feature (Full Version)',
    reasonClasses: (maxClasses) =>
      `You reached the Free Trial limit (${maxClasses} class max).`,
    reasonStudents: (maxStudents) =>
      `You reached the Free Trial student cap (${maxStudents} students per class).`,
    reasonBackup: 'Live JSON auto-backup, export, and import are exclusive to subscribers.',
    reasonMatch: 'Live Challenge Arena, Teams Mode, and Team Spin Wheel are exclusive to subscribers.',
    reasonStatement: 'Student Account Statement, progression chart, and ledger are exclusive to subscribers.',
    reasonTimer: 'Fullscreen Interactive Activity Timer is exclusive to subscribers.',
    reasonSpotlight: 'Broadcast Spotlight cards and Auto-Cycle are exclusive to subscribers.',
    reasonThemes: 'Pro Interface Layouts (PS5 Horizon / Classic Ledger / Command Split) are exclusive to subscribers.',
    reasonPassword: 'Class password protection is exclusive to subscribers.',
    reasonGeneral: 'You are currently running the Restricted Free Trial of Class Arena.',
    lockedFeatureNote: 'The free version only covers basic scoring — subscribe to unlock the full classroom arena.',
    proBadge: 'PRO',
    passwordLockedHint: 'Class password lock is available in the Full Version only',
    freeVsProTitle: 'Free Trial vs. Paid Subscription',
    freeColumnTitle: 'Free Trial',
    proColumnTitle: 'Subscribers (Full)',
    freeItems: (maxClasses, maxStudents) => [
      `${maxClasses} class & ${maxStudents} students max`,
      'Basic point adjustments & standings',
      'Basic random student wheel only',
      'Default layout only',
    ],
    proItems: [
      'Unlimited classes & students + student transfer',
      'Live Challenge (1v1 / Teams) + Team Wheel',
      'Student Statement + full points progression chart',
      'All 4 UI Layouts (PS5 / Classic / Command / TV)',
      'Activity Timer + Auto Broadcast Spotlight',
      'Class passwords + Live JSON backup + Protected EXE',
    ],
    fullFeaturesNote: 'Subscribe now for an unrestricted online account or protected offline EXE/HTML license.',
    contactCta: 'Contact PPT Administration to unlock the Full Version:',
    continueTrialBtn: 'Continue Free Trial',
    studentsCapHint: (maxStudents) => `Free cap: max ${maxStudents} students`,
    studentsTrimmedToast: (kept, maxStudents) =>
      `Added ${kept} student(s) — Free Trial cap is ${maxStudents} students per class.`,
    remainingSlotsHint: (remaining, maxStudents) =>
      `${remaining} slot(s) left out of ${maxStudents} in Free Trial`,
  },
};

export function getStrings(lang: Language): AppStrings {
  return lang === 'en' ? EN_STRINGS : AR_STRINGS;
}

export function getCategoryLabel(
  cat: EditableCategory | 'competitionPoints',
  lang: Language
): string {
  return getStrings(lang).categories[cat];
}

export function formatPointsCount(n: number, lang: Language, accusative = false): string {
  if (lang === 'en') {
    return n === 1 ? '1 point' : `${n} points`;
  }
  if (n === 1) return 'نقطة واحدة';
  if (n === 2) return accusative ? 'نقطتين' : 'نقطتان';
  if (n >= 3 && n <= 10) return `${n} نقاط`;
  return `${n} نقطة`;
}

export function formatRelativeTime(isoString: string, lang: Language): string {
  const seconds = Math.max(0, Math.floor((Date.now() - new Date(isoString).getTime()) / 1000));
  if (lang === 'en') {
    if (seconds < 60) return 'now';
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    return `${days}d ago`;
  }
  if (seconds < 60) return 'الآن';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `منذ ${minutes} د`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `منذ ${hours} س`;
  const days = Math.floor(hours / 24);
  return `منذ ${days} ي`;
}

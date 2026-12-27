# Visual regression report · Phase 4

**PARTIALLY VERIFIED.** 893 primary pairs across 129 role and screen states. None of the 345 byte differences was an encoding-only difference. The original post-stabilization images are the reference. Matching functions and metadata do not establish identical pixels.

## Method

The desktop Chromium runner uses isolated profiles, cached dependency bytes, en-US, Asia/Kolkata and the existing 24 December 2026 reference clock on the applicable visual runs. Deadline and authorization checks keep their existing clock rules. The test waits for fonts, uses the inherited viewport transitions and captures JPEGs at quality 87. The established 11 ERP state recaptures verify the raw hashes before substituting the corresponding seven-size captures. Default captures remain on disk. No images were masked or baselines replaced.

The comparison verifies both digests, dimensions, route order, table, form, text and chart metadata. Each non-identical JPEG is decoded, then tested for any RGB change and separately for an absolute channel delta above 16. The latter diagnostic uses the unchanged comparator. Bounding rectangles include both endpoints and cover only pixels above 16. Percentage values round to four decimals. A rounded zero is insufficient to establish pixel equality.

The evidence JSON indexes every pair by relative filename in images. It includes hash comparison with Phase 3.4, changed pixel count, peak channel change, bounding box, classification and DOM samples where applicable. Read file names against migration-docs/baseline-post-stabilization and the preview group in source. Artifact root and capture commands are listed in PHASE_4_REPORT.md.

| Outcome | Pairs |
|---|---|
| F03 · Unresolved body or mixed difference | 172 |
| Byte-identical | 548 |
| C02 · Record ordering | 7 |
| F01 · Low-amplitude raster difference | 42 |
| F02 · Unresolved header difference | 80 |
| C04 · Transition timing, settled pair checked | 2 |
| C05 · Hover or transition variation | 22 |
| C03 · Dynamic date or deadline | 20 |

Of the 350 differing Phase 3.4 files, 296 reproduced the earlier preview bytes, 45 changed but still differed, and nine became exact. Four previously exact files changed. One faculty holiday-calendar capture remained below threshold. The other three were librarian fines, reports and digital ID at 1024×768. Their changes above 16 were confined to the header.

## Size and responsive diagnostics

| Viewport | Pairs | Identical bytes | Pairs above 16 | Max changed % |
|---|---|---|---|---|
| 1024x768 | 127 | 67 | 58 | 1.236 |
| 1366x768 | 127 | 74 | 53 | 4.0307 |
| 1440x900 | 128 | 82 | 37 | 6.9488 |
| 1920x1080 | 127 | 52 | 61 | 2.4878 |
| 360x800 | 128 | 102 | 24 | 1.9063 |
| 390x844 | 129 | 97 | 24 | 1.6679 |
| 768x1024 | 127 | 74 | 46 | 3.502 |

The eight-width dashboard sweep added 767, 769, 1023 and 1025 pixel boundary tests. All 40 paired samples matched for view bounds, control counts, content typography and spacing, chart and modal bounds, horizontal scroll containers, overflow and small or clipped control indicators. The primary DOM sweep flagged 0 positive root overflow measurements, 683 frames with at least one dimension under 24 CSS pixels on a control and 585 with possible text clipping. These are screening signals. They include compact controls and intentional ellipses. They do not certify touch accessibility or indicate a regression on their own.

## Additional paired states

| Scenario | Pairs | Identical bytes | Max changed % |
|---|---|---|---|
| library | 16 | 10 | 0.0577 |
| lms | 22 | 11 | 0.1294 |
| review | 20 | 7 | 0.182 |
| settled | 5 | 3 | 0.0285 |
| loading | 14 | 12 | 0.0863 |
| collapsed | 1 | 0 | 0.1698 |

## Investigation

C categories identify the best-supported **dominant** effect. They do not explain every residual pixel. F categories remain unresolved, including 42 low-amplitude differences, 80 header-only differences and 172 body or mixed differences in the primary matrix. No confirmed missing screen, control, or responsive regression was established.

- **C02, row order.** In the persisted classes table, Demo Section A and TEST26-A change places. The paired mobile captures show the same fields and both rows. The query reads the collection without an explicit business sort and creates a generated document ID. The seven change regions correspond to the rows. Key-based persistence assertions passed.
- **C03, dates.** The leave and lab header differences in this group are confined to the date region. Quiz-cohort deadline dates and times come from relative fixtures. The mobile pair showed Dec 23/25 versus Dec 26/28 with the same expired, submitted and open states. The supplemental first LMS comparison also caught a window scroll offset of 71 pixels. A repeat of the same preview and original put both at 71 with matching text and the second answer still selected. The final 22 LMS pairs include the repeat. The first attempts remain in retries/lms and retries/lms-preview.
- **C04, transitions.** The largest primary difference of 6.9488% was the 1440×900 faculty balance. The reference sidebar was partway through a width change. Both showed 3 of 5 and 2 used. A paired settled run measured 0.0063%, confined above threshold to x 657–678 and y 192–214. The generated report at 1366×768 differed by 4.0307% with a small vertical shift across the card. Its settled pair was byte-identical. These are independent comparisons with matching setup. They do not replace primary scores.
- **C05, hover.** System Administration at 768×1024 showed the border and elevation on User Profile in the reference and Admin Management in preview. All four cards remained. The corresponding settled pair measured 0.0285%. The nine category captures at this width share the same hover styling and small vertical translations. The desktop leave form and several notification cards show a dominant three-pixel movement. Existing css/admin-portal.css and css/styles.css apply a three-pixel lift and animate transform, borders and shadows. The static CSS digests match. This is a likely interaction-state effect.
- **F01–F03.** The remaining 294 primary files, plus unexplained supplemental differences, are identified by filename, state and role in the JSON. Each non-identical pair has a changed-pixel count and peak difference. Non-empty rectangles include the min/max coordinates of every above-threshold change. Retain these for comparison with a controlled pointer, platform font cache and animation clock before giving visual sign-off. The 1024×768 faculty digital learning header is tracked individually too.

For additional localization, regions4.py examined the decoded brightness of each non-identical primary pair. It separates header-only rectangles and measures small vertical displacements of individual 160×96 blocks against offsets of up to three pixels. The verticalMatchShare is the share of observed block error in regions where translation reduced the local brightness error by more than 60%. This is a diagnostic of movement. No offset, tolerance change or mask is applied to the recorded pixel score. Browser checks additionally exercise modal dismissal, hidden controls, menu and table behavior, keyboard focus, resizing and scrolling. The viewport samples cannot establish that every hit target, print layout or device is usable.


## State index

The final two columns give the largest percentage of pixels above threshold in any capture of this state and the matching rectangle. The individual JSON rows retain smaller unexplained differences, including changes below the threshold.

| Role and state | Pairs | Exact | Max % | Rectangle |
|---|---|---|---|---|
| admin/admin-category-academic-management | 7 | 0 | 3.3567 | [9, 16, 755, 877] |
| admin/admin-category-attendance | 7 | 0 | 2.071 | [9, 16, 735, 649] |
| admin/admin-category-campus-operations | 7 | 0 | 2.3544 | [11, 16, 735, 649] |
| admin/admin-category-digital-learning | 7 | 6 | 2.2457 | [11, 16, 735, 649] |
| admin/admin-category-examination | 7 | 2 | 2.1867 | [9, 16, 735, 847] |
| admin/admin-category-faculty-management | 7 | 2 | 2.2898 | [11, 16, 735, 847] |
| admin/admin-category-reports-analytics | 7 | 6 | 2.2625 | [11, 16, 735, 649] |
| admin/admin-category-student-management | 7 | 0 | 2.0332 | [10, 16, 735, 649] |
| admin/admin-category-system-administration | 7 | 0 | 3.502 | [11, 16, 757, 873] |
| admin/admin-lab-reports | 7 | 5 | 0.3229 | [1056, 16, 1245, 63] |
| admin/admin-leave-management | 7 | 5 | 0.4707 | [642, 80, 751, 127] |
| admin/admin-management | 7 | 5 | 1.3208 | [14, 444, 753, 705] |
| admin/admin-management-openAddModal | 7 | 6 | 0 | – |
| admin/assignments | 7 | 7 | 0 | – |
| admin/attendance-history | 7 | 3 | 0.3948 | [1056, 16, 1245, 63] |
| admin/change-password | 7 | 7 | 0 | – |
| admin/classes | 7 | 6 | 0.2219 | [496, 197, 751, 234] |
| admin/classes-openAddModal | 7 | 7 | 0 | – |
| admin/classes-persistent | 7 | 0 | 1.9063 | [28, 586, 231, 695] |
| admin/dashboard | 7 | 4 | 1.4931 | [693, 576, 1343, 767] |
| admin/departments | 7 | 6 | 0.2219 | [496, 197, 751, 234] |
| admin/departments-openAddModal | 7 | 7 | 0 | – |
| admin/digital-id | 7 | 6 | 0.7871 | [509, 197, 750, 234] |
| admin/digital-learning | 7 | 5 | 0.2573 | [1376, 16, 1551, 63] |
| admin/digital-learning-openUploadModal | 7 | 7 | 0 | – |
| admin/exam-form-management | 7 | 5 | 0.5947 | [565, 197, 750, 234] |
| admin/exam-form-management-openCreatePeriodModal | 7 | 7 | 0 | – |
| admin/exam-results | 7 | 6 | 0.5947 | [565, 197, 750, 234] |
| admin/faculty | 7 | 5 | 0.5099 | [544, 80, 753, 542] |
| admin/faculty-open | 7 | 0 | 0.0137 | [178, 568, 207, 579] |
| admin/faculty-openAddModal | 7 | 6 | 0 | – |
| admin/holiday-calendar | 7 | 5 | 0.3942 | [880, 166, 1039, 223] |
| admin/login | 7 | 7 | 0 | – |
| admin/mark-attendance | 7 | 3 | 1.6155 | [24, 16, 1341, 627] |
| admin/mid-term-marks | 7 | 5 | 0.1475 | [565, 197, 751, 234] |
| admin/notifications | 7 | 0 | 1.4617 | [26, 16, 1339, 685] |
| admin/notifications-menu | 7 | 4 | 0.4987 | [1057, 16, 1245, 63] |
| admin/profile | 7 | 7 | 0 | – |
| admin/profile-menu | 7 | 5 | 0.3294 | [1056, 16, 1247, 63] |
| admin/quizzes | 7 | 6 | 0.4467 | [644, 80, 751, 121] |
| admin/reports | 7 | 7 | 0 | – |
| admin/reports-generated | 7 | 4 | 4.0307 | [31, 260, 1331, 644] |
| admin/reports-group | 7 | 0 | 0.916 | [40, 496, 1311, 703] |
| admin/reports-individual | 7 | 0 | 0.7407 | [40, 400, 1319, 703] |
| admin/reports-low | 7 | 3 | 0.4394 | [288, 77, 1625, 745] |
| admin/settings | 7 | 7 | 0 | – |
| admin/students | 7 | 5 | 0.0097 | [708, 558, 718, 575] |
| admin/students-loading | 7 | 7 | 0 | – |
| admin/students-open | 7 | 6 | 0.0191 | [288, 560, 302, 574] |
| admin/students-openAddModal | 7 | 6 | 0 | – |
| admin/students-openPromotionModal | 7 | 7 | 0 | – |
| admin/subjects | 7 | 6 | 0.0069 | [720, 456, 734, 466] |
| admin/subjects-openAddModal | 7 | 7 | 0 | – |
| admin/timetable | 7 | 5 | 0.451 | [644, 80, 751, 121] |
| admin/timetable-openAddExceptionModal | 7 | 6 | 0 | – |
| admin/timetable-openAddMasterModal | 7 | 7 | 0 | – |
| admin/timetable-weekly | 7 | 5 | 0.4707 | [642, 80, 751, 127] |
| faculty/attendance-history | 7 | 4 | 0.0078 | [1676, 20, 1711, 49] |
| faculty/balance-current | 7 | 0 | 6.9488 | [0, 0, 1407, 899] |
| faculty/balance-missing | 7 | 0 | 0.2711 | [614, 40, 1407, 233] |
| faculty/change-password | 7 | 4 | 0.054 | [1673, 16, 1715, 58] |
| faculty/dashboard | 7 | 1 | 0.0271 | [129, 21, 250, 38] |
| faculty/digital-id | 7 | 5 | 0.0489 | [1675, 16, 1715, 59] |
| faculty/digital-learning | 7 | 3 | 0.05 | [95, 21, 291, 40] |
| faculty/holiday-calendar | 7 | 4 | 0.0556 | [1673, 16, 1716, 59] |
| faculty/leave-approvals | 7 | 5 | 0.0646 | [74, 20, 248, 40] |
| faculty/leave-management | 7 | 3 | 3.6133 | [322, 26, 1324, 674] |
| faculty/leave-with-balance | 7 | 0 | 0.2468 | [1090, 40, 1333, 653] |
| faculty/mark-attendance | 7 | 4 | 0.16 | [72, 17, 255, 38] |
| faculty/mid-term-marks | 7 | 4 | 0.1531 | [72, 17, 247, 38] |
| faculty/notifications | 7 | 0 | 0.9879 | [321, 26, 1324, 680] |
| faculty/notifications-menu | 7 | 3 | 0.1339 | [74, 19, 271, 40] |
| faculty/profile | 7 | 5 | 0.0489 | [1675, 16, 1715, 59] |
| faculty/quizzes | 7 | 4 | 0.0556 | [1673, 16, 1716, 59] |
| faculty/timetable | 7 | 5 | 0.0489 | [1675, 16, 1714, 57] |
| lab_assistant/change-password | 7 | 5 | 0.1399 | [75, 20, 257, 40] |
| lab_assistant/dashboard | 7 | 6 | 0.0614 | [75, 18, 336, 37] |
| lab_assistant/digital-learning | 7 | 5 | 0.05 | [95, 21, 291, 40] |
| lab_assistant/lab-problem-report | 7 | 5 | 0.0489 | [1675, 16, 1714, 57] |
| lab_assistant/laboratory | 7 | 4 | 0.1195 | [84, 21, 334, 40] |
| lab_assistant/laboratory-assigned | 7 | 0 | 0.1816 | [265, 88, 343, 102] |
| lab_assistant/my-lab-reports | 7 | 5 | 0.0489 | [1675, 16, 1715, 59] |
| lab_assistant/notifications | 7 | 0 | 0.9841 | [321, 166, 1324, 680] |
| lab_assistant/notifications-menu | 7 | 6 | 0.0216 | [1674, 16, 1713, 58] |
| lab_assistant/profile | 7 | 4 | 0.0489 | [1675, 16, 1715, 59] |
| librarian/change-password | 7 | 6 | 0.1528 | [75, 16, 263, 45] |
| librarian/digital-id | 7 | 6 | 0.0056 | [89, 19, 94, 36] |
| librarian/holiday-calendar | 7 | 6 | 0.1558 | [75, 18, 254, 40] |
| librarian/library-books | 7 | 3 | 0.1642 | [74, 17, 265, 41] |
| librarian/library-books-openAddBookModal | 7 | 6 | 0 | – |
| librarian/library-circulation | 7 | 6 | 0.0139 | [195, 20, 215, 36] |
| librarian/library-dashboard | 7 | 2 | 0.1731 | [75, 17, 651, 640] |
| librarian/library-fines | 7 | 6 | 0.1444 | [74, 16, 261, 40] |
| librarian/library-members | 7 | 6 | 0.116 | [75, 19, 254, 40] |
| librarian/library-reports | 7 | 6 | 0.006 | [114, 25, 126, 37] |
| librarian/library-reservations | 7 | 5 | 0.006 | [145, 25, 158, 36] |
| librarian/library-settings | 7 | 0 | 0.0473 | [114, 25, 711, 303] |
| librarian/notifications | 7 | 0 | 2.0647 | [321, 295, 1324, 680] |
| librarian/notifications-menu | 7 | 2 | 0.0623 | [1528, 16, 1716, 415] |
| librarian/profile | 7 | 7 | 0 | – |
| student/attendance-history | 7 | 0 | 0.0069 | [128, 547, 135, 555] |
| student/attendance-own | 7 | 5 | 0.8801 | [266, 88, 1399, 600] |
| student/change-password | 7 | 7 | 0 | – |
| student/dashboard | 7 | 2 | 0.3785 | [784, 32, 1809, 637] |
| student/dashboard-lms | 7 | 0 | 0.0427 | [198, 191, 223, 206] |
| student/digital-id | 7 | 6 | 0 | – |
| student/digital-learning | 7 | 6 | 0 | – |
| student/exam-form | 7 | 6 | 0 | – |
| student/exam-results | 7 | 2 | 0.0125 | [384, 320, 453, 766] |
| student/hall-ticket | 7 | 5 | 0 | None |
| student/holiday-calendar | 7 | 5 | 0 | None |
| student/library | 7 | 5 | 0 | None |
| student/mark-attendance | 7 | 6 | 0 | – |
| student/mid-term-marks | 7 | 7 | 0 | – |
| student/mobile-sidebar | 2 | 2 | 0 | – |
| student/notifications | 7 | 0 | 1.0612 | [267, 336, 1345, 661] |
| student/notifications-menu | 7 | 2 | 0.2614 | [1152, 12, 1335, 56] |
| student/profile | 7 | 5 | 0 | None |
| student/profile-menu | 7 | 2 | 0.1466 | [1152, 16, 1329, 61] |
| student/quizzes | 7 | 6 | 0 | – |
| student/quizzes-cohort | 7 | 0 | 0.5153 | [44, 363, 325, 782] |
| student/section-assignments | 7 | 7 | 0 | – |
| student/section-courses | 7 | 7 | 0 | – |
| student/section-lab | 7 | 6 | 0 | – |
| student/section-materials | 7 | 6 | 0 | – |
| student/section-quizzes | 7 | 7 | 0 | – |
| student/section-videos | 7 | 7 | 0 | – |
| student/settings-denied | 2 | 1 | 0 | – |
| student/timetable | 7 | 6 | 0 | – |

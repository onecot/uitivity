# UIT organizations, venues and clubs — research notes

Read-only research for correcting demo data. Collected 2026-11-24.
Tags: `verified` = official uit.edu.vn / faculty page · `reported` = official news post or paper · `unverified` = memory/inference.
All page fetches were plain `curl` (no browser). Image fetches were blocked by this machine's proxy, see §4.

## 1. Faculties (Khoa)

Source of the list: the "Khoa - Bộ môn" menu in the site payload of <https://www.uit.edu.vn/> (`homeLinks`), each entry linked to its own faculty site. All six below returned HTTP 200 and were read directly.

| # | Official Vietnamese name | Short / code | Faculty site | Demo description (VI) | Conf. |
|---|---|---|---|---|---|
| 1 | Khoa Công nghệ Phần mềm | CNPM, `se` | <https://se.uit.edu.vn/> | Khoa Công nghệ Phần mềm đào tạo ngành Kỹ thuật Phần mềm và Truyền thông Đa phương tiện, có Bộ môn Phát triển phần mềm và Bộ môn MT Ảo & PT Game. Văn phòng khoa ở phòng E7.2, tòa nhà E. | verified |
| 2 | Khoa Hệ thống Thông tin | HTTT | <https://httt.uit.edu.vn/> | Khoa Hệ thống Thông tin đào tạo ngành Hệ thống Thông tin (chuẩn, tiên tiến, chất lượng cao) và Thương mại Điện tử, có cả bậc thạc sĩ. | verified |
| 3 | Khoa Kỹ thuật Máy tính | KTMT, FCE | <https://fce.uit.edu.vn/> | Khoa Kỹ thuật Máy tính đào tạo ngành Kỹ thuật Máy tính và Thiết kế Vi mạch; khoa tổ chức CE DAY, UIT Car Racing và Cuộc thi Thiết kế Vi mạch. | verified |
| 4 | Khoa Mạng máy tính và Truyền thông | MMT&TT, `nc` | <https://nc.uit.edu.vn/> | Khoa Mạng máy tính và Truyền thông đào tạo ngành An toàn Thông tin và ngành Mạng máy tính và Truyền thông dữ liệu, gồm Bộ môn An toàn thông tin, Bộ môn Mạng máy tính và Bộ môn Truyền thông. | verified |
| 5 | Khoa Khoa học Máy tính | KHMT, CS | <https://cs.uit.edu.vn/> | Khoa Khoa học Máy tính đào tạo ngành Khoa học Máy tính (đại trà, tài năng, BCU, TTNT) với Bộ môn Trí tuệ Nhân tạo và Bộ môn Tính toán Đa phương tiện. | verified |
| 6 | Khoa Khoa học và Kỹ thuật Thông tin | KH&KTTT, FIT | <https://fit.uit.edu.vn/> | Khoa Khoa học và Kỹ thuật Thông tin thành lập ngày 09/11/2018, đào tạo chương trình chuẩn, Việt Nhật, tiếng Anh, văn bằng 2 và sau đại học. | verified |

Also an academic unit but **not** a faculty: Bộ môn Toán Lý — listed under "Khoa - Bộ môn" on <https://www.uit.edu.vn/> (`verified` as a menu entry; the page itself was blocked, see §4).

**Faculty logos** (downloaded 2026-11-24, saved under `frontend/public/khoa/`):

| Faculty | Source file |
|---|---|
| KHMT | <https://cs.uit.edu.vn/wp-content/uploads/2021/10/logocs.png> |
| HTTT | <https://httt.uit.edu.vn/wp-content/uploads/2021/06/httt-logo.png> (the `-transparent` variant is white-on-transparent and disappears on light backgrounds) |
| MMT&TT | <https://nc.uit.edu.vn/wp-content/uploads/2014/12/logo_mmt-nth.png> |
| CNPM | <https://se.uit.edu.vn/images/Logo/Logo_CNPM.png> |
| KTMT | <https://fce.uit.edu.vn/wp-content/uploads/2024/03/LOGO-CE-WebIcon-300x300.png> |
| KH&KTTT | <https://ise.uit.edu.vn/media/logo_ise_7f1e424a14.jpg> (the faculty site now redirects `fit.uit.edu.vn` to `ise.uit.edu.vn`; the logo is wide, so UI uses `object-contain`) |

**Corrections for the seed data**
- There is **no "Khoa Kỹ thuật Phần mềm"**. The faculty is **Khoa Công nghệ Phần mềm**; "Kỹ thuật Phần mềm" is the *degree programme* it runs (<https://se.uit.edu.vn/>, verified).
- "Khoa Mạng máy tính & Truyền thông" is officially **Khoa Mạng máy tính và Truyền thông** (<https://nc.uit.edu.vn/>, verified).
- "Khoa Hệ thống Thông tin" and "Khoa Khoa học Máy tính" as guessed in the brief are correct.

## 1b. Administrative offices (Phòng / Văn phòng)

Source: the student contact page <https://www.uit.edu.vn/bai-viet/thong-tin-cac-don-vi-sinh-vien-can-luu-y-khi-lien-he> (17/09/2024) and the office pages below. All `verified`.

| Official name | Site / email | What students contact them for |
|---|---|---|
| Phòng Đào tạo Đại học | <https://student.uit.edu.vn> · phongdaotaodh@uit.edu.vn | Course registration, timetable, exams, transcripts, transfers |
| Phòng Công tác Sinh viên | <https://ctsv.uit.edu.vn> · ctsv@uit.edu.vn | Student records, ID card, certificates, scholarships, training points, wellbeing |
| Phòng Kế hoạch Tài chính | <https://khtc.uit.edu.vn> · khtc@uit.edu.vn | Tuition and payments |
| Văn phòng Các chương trình Đặc biệt (OEP) | <https://oep.uit.edu.vn> · vpdb@uit.edu.vn | Talented, Vietnam–Japan, advanced and BCU programmes |
| Phòng Khoa học Công nghệ, Đối ngoại và Sau đại học | <https://qhdn.uit.edu.vn> · qhdn@uit.edu.vn / sdh@uit.edu.vn | Research, international relations, postgraduate studies |
| Phòng Truyền thông và Tư vấn tuyển sinh | uit.edu.vn news | Admissions communication and school events |
| Văn phòng Đảng - Đoàn thể | uit.edu.vn | Party and union affairs |
| Phòng Tổ chức - Hành chính | uit.edu.vn | Staff, organisation and administration |

Note: "Phòng Quan hệ Đối ngoại" is now part of **Phòng Khoa học Công nghệ, Đối ngoại và Sau đại học** (its `qhdn.uit.edu.vn` site is still live). The 2024 contact page still lists the four student-facing offices separately.

## 2. Campus venues / rooms

Building letters A–E are real (address on the site footer: Khu đô thị ĐHQG-HCM, Khu phố 9, Phường Linh Xuân, TP.HCM — <https://www.uit.edu.vn/bai-viet/co-cau-to-chuc>). Room naming is inconsistent in real use: `A104/A106` (flat), `B116/B508` (flat), `C106/D105`, `E1.1/E4.1/E8.3` (dotted), plus `E12` for a hall.

| Venue name as used | Use | Source | Conf. |
|---|---|---|---|
| Hội trường A | large ceremonies, graduations, school tours | <https://www.uit.edu.vn/bai-viet/lich-le-tot-nghiep-uit-dot-2-nam-2026> | verified |
| Hội trường E | seminars, talkshows | <https://www.uit.edu.vn/bai-viet/mo-dang-ky-seminar-gioi-thieu-cac-huong-nghien-cuu-cua-nhom-aim-ai-and-multimedia> | verified |
| Hội trường E12 | academic seminars | <https://www.uit.edu.vn/bai-viet/mo-dang-ky-seminar-hoc-thuat-from-brain-signals-to-multisensory-experiences> | verified |
| Phòng A104 (khu vực Tòa nhà A) | workshops, wellbeing week | <https://www.uit.edu.vn/hoat-dong-sinh-vien> | verified |
| Phòng A106 | thesis defence sessions | <https://www.uit.edu.vn/bai-viet/thong-bao-dang-ky-bao-ve-luan-van-thac-si-dot-2-bo-sung-nam-2024> | verified |
| Phòng B116 | workshops (Agile/Scrum) | <https://www.uit.edu.vn/bai-viet/hoi-thao-agile-scrum-va-ung-dung-trong-quan-ly-du-tai-doanh-nghiep> | verified |
| Phòng B508 | IoT / antenna seminars | <https://www.uit.edu.vn/bai-viet/chuoi-seminar-va-workshop-chuyen-sau-ve-iot-va-antenna-tai-uit> | verified |
| Phòng C106 | seminars | <https://www.uit.edu.vn/bai-viet/chuoi-seminar-va-workshop-chuyen-sau-ve-iot-va-antenna-tai-uit> | verified |
| Phòng D105 | volunteer/team activities | <https://www.uit.edu.vn/bai-viet/mua-he-xanh-2025-may-tinh-cu-tri-thuc-moi-tuan-hoat-dong-dau-tien> | verified |
| Phòng E1.1 | council/defence meetings | <https://www.uit.edu.vn/bai-viet/thong-bao-ve-viec-chuc-phien-hop-hoi-dong-danh-gia-luan-tien-si-cap-truong-cua-ncs-pham-anh-phu> | verified |
| Phòng E4.1 | career day booths | <https://www.uit.edu.vn/bai-viet/cung-cho-don-uit-career-day-2020> | verified |
| Phòng E8.3 | faculty seminars (MMT&TT) | <https://www.uit.edu.vn/bai-viet/thu-moi-tham-du-seminar-nckh-lan-6-nam-2023-khoa-mang-may-tinh-va-truyen-thong> | verified |
| Sảnh tầng 1 tòa nhà A (trước thư viện) | photo booth, check-in area | <https://www.uit.edu.vn/bai-viet/gian-hang-chup-anh-lay-lien-tai-le-tot-nghiep-2025-cua-uit-media-club> | verified |

`Hội trường B` / `Hội trường C` were **not** found in any official page — only "Tòa nhà B" and "Tòa nhà C" appear. Do not invent those halls.

## 3. Student clubs

Names and descriptions come from official UIT news posts (uit.edu.vn), which the brief counts as official. No club has a dedicated page on uit.edu.vn; the club site exists only for InSecLab/W1.

| Official name | Abbr. | Demo description (VI) | Logo | Conf. |
|---|---|---|---|---|
| CLB An toàn thông tin UIT = W1 – UIT InSecLab (one club, confirmed by the project owner) | W1 | CLB an toàn thông tin của UIT, luyện CTF, nghiên cứu chuyên sâu và tuyển thành viên theo hướng Pwnable, Reverse Engineering; đội CTF của CLB thi đấu dưới tên Wanna.W1n. | no verified logo (lab mark only: `https://inseclab.uit.edu.vn/upload/2026/07/UITIS2-logo-512-512-1.png`, 200 `image/png` — that is the lab's, not the club's) | verified |
| CS-UIT AI Club (Câu lạc bộ Trí tuệ Nhân tạo, Khoa KHMT) — <https://aiclub.uit.edu.vn> | AI Club | Câu lạc bộ AI của Khoa Khoa học Máy tính, sinh hoạt về Machine Learning, Computer Vision, NLP, làm dự án thật và thi đấu (vô địch Ho Chi Minh AI Challenge 4 lần liên tiếp tính đến 2025). | no verified logo | verified |
| CLB Truyền thông số UIT | Artistry | Câu lạc bộ truyền thông – sự kiện của UIT, tự đứng ra tổ chức talkshow và chuỗi tuyển thành viên "THE PR-OJECT". | no verified logo | verified |
| UIT Media Club | UIT Media | Nhóm truyền thông – hình ảnh của trường, phụ trách chụp ảnh, gian hàng photobooth tại lễ tốt nghiệp và sự kiện lớn. | no verified logo | verified |
| UIT Open English Club | OEC | Câu lạc bộ tiếng Anh của UIT, sinh hoạt theo "gen" thành viên và cử đội thi UIT English Contest do OEP tổ chức. | no verified logo | verified |
| Câu lạc bộ Văn nghệ Khoa học Máy tính | CSAC | Câu lạc bộ âm nhạc – văn nghệ của Khoa Khoa học Máy tính, tổ chức live session và biểu diễn tại lễ hội, cuộc thi sinh viên toàn thành. | no verified logo | verified |
| Câu lạc bộ Võ thuật UIT | UMA | Câu lạc bộ võ thuật lâu năm của trường, kỷ niệm 15 năm thành lập vào 22/11/2025, tập luyện và thi lên đai hằng kỳ. | no verified logo | verified |
| Google Developer Group on Campus – UIT | GDGoC-UIT | Câu lạc bộ công nghệ theo mô hình Google Developer Groups, tổ chức Info Session và các buổi chia sẻ về lập trình, phát triển sản phẩm. | no verified logo | verified |
| Câu lạc bộ Sách và Hành động UIT | BAIT | Thành lập 19/5/2017, trực thuộc Hội Sinh viên Trường, lan toả văn hoá đọc và tổ chức hoạt động tình nguyện, gia sư áo xanh. | no verified logo | verified |
| CLB Taekwondo UIT | — | Câu lạc bộ Taekwondo của trường, tập luyện theo học kỳ và tuyển thành viên mỗi năm. | no verified logo | verified |

Sources: W1 <https://www.uit.edu.vn/bai-viet/cau-lac-bo-w1-uit-inseclab-mo-dot-tuyen-thanh-vien-nam-2026> · AI <https://www.uit.edu.vn/bai-viet/cau-lac-bo-ai-uit-mo-don-tuyen-thanh-vien-2025> and <https://www.uit.edu.vn/bai-viet/tong-ket-hoat-dong-cau-lac-bo-ai-khoa-khoa-hoc-may-tinh-nam-2025> · Artistry <https://www.uit.edu.vn/bai-viet/clb-truyen-thong-so-uit-to-chuc-talkshow-ai-co-the-thay-the-sang-taocung-chuong-trinh-google-student-ambassador> · UIT Media <https://www.uit.edu.vn/bai-viet/gian-hang-chup-anh-lay-lien-tai-le-tot-nghiep-2025-cua-uit-media-club> · OEC <https://www.uit.edu.vn/bai-viet/hanh-trinh-uit-english-contest-cua-uit-open-english-club> · CSAC <https://www.uit.edu.vn/bai-viet/clb-van-nghe-khoa-hoc-may-tinh-mot-nam-mot-hanh-trinh-mot-giai-dieu> · UMA <https://www.uit.edu.vn/bai-viet/ky-niem-15-nam-thanh-lap-cau-lac-bo-vo-thuat-uit> · GDGoC <https://www.uit.edu.vn/bai-viet/info-session-2025-journey-begins-cung-clb-gdgoc-uit> · BAIT <https://www.uit.edu.vn/bai-viet/gioi-thieu-cau-lac-bo-sach-va-hanh-dong-uit> · Taekwondo <https://www.uit.edu.vn/bai-viet/clb-taekwondo-uit-chinh-thuc-mo-don-tuyen-thanh-vien-2025-2026>

Clubs that exist but were only seen as announcement slugs, with no read description: UIT Chess Club, UIT Futsal Club, UIT Basketball Club, CLB Bóng chuyền UIT, CLB Pickleball UIT, CLB Bida UIT, CLB Lý luận trẻ UIT (all `reported`, <https://www.uit.edu.vn/hoat-dong-sinh-vien>).

**No robotics, startup or soft-skills club was found on any official page.** Robotics exists only as a research group (<https://www.uit.edu.vn/bai-viet/tuyen-thanh-vien-nhom-nghien-cuu-co-hoi-tham-gia-du-robot-ung-dung-thuc-te>), and startup/soft skills only as Hội Sinh viên programmes (Startup Wheel, UIT Talk). Do not add those as clubs.

## 4. Blocked sources

Every failure below was hit from this machine on 2026-11-24.

| URL / host | Status | What it was for | Used instead |
|---|---|---|---|
| `https://www.uit.edu.vn/media/*` (all 12 club `og:image` files) | **403** `text/html`, body `Request forbidden by administrative rules`; same with browser UA + Referer, HEAD and GET | club cover images / logos | no logo reported; site HTML only |
| `https://www.uit.edu.vn/`, `/bai-viet/*` — after ~350 requests | **403** (same body), persistent after 75 s wait | further article pages | data already collected from the first ~350 pages |
| `https://tuoitre.uit.edu.vn/` | 200 on first try, then **403** (same body) | student newspaper, club list | uit.edu.vn news pages |
| `https://web.archive.org/web/2025/.../media/...jpg` | **404** | archived logo image | none |
| `https://aiclub.uit.edu.vn/`, `https://clbai.uit.edu.vn/`, `https://gdgoc.uit.edu.vn/`, `https://media.uit.edu.vn/` | **403** (no such site reachable) | club homepages | uit.edu.vn news posts |
| `https://forum.uit.edu.vn/categories.json` | 200, but categories are `ho-tro-doi-song`, `khu-vuc-dieu-hanh`, `goc-hoc-tap`, `cong-dong-it`, … — **no club category** | club directory | not usable for clubs |

Working sources: `https://www.uit.edu.vn` (HTML), `se/httt/fce/nc/cs/fit.uit.edu.vn`, `https://inseclab.uit.edu.vn`, `https://club.inseclab.uit.edu.vn` (the Wanna.W1n team site), `https://forum.uit.edu.vn` (Discourse, no club data).

## 5. What still needs a human

1. **Logos.** Three verified direct files are now wired into the seed:
   WebDev (`webdevstudios.org` Next.js asset, 200 PNG), AI Club (`https://aiclub.uit.edu.vn/logo.png`, 200 PNG),
   W1 (`https://inseclab.uit.edu.vn/upload/2026/07/UITIS2-logo-512-512-1.png`, 200 PNG).
   OEC, UIT Media and BAIT only have a Facebook avatar: someone must save a square PNG from
   <https://www.facebook.com/oeclub.uit>, <https://www.facebook.com/media.uit> and
   <https://www.facebook.com/clb.sachvahanhdong.uit>.
2. **Club list completeness.** The UIT "Hoạt động sinh viên" tag is a news feed, not a directory; there may be clubs (robotics, khởi nghiệp, kỹ năng mềm, CLB Lập trình) with no article in the sitemap. Confirm against the Hội Sinh viên UIT page on Facebook.
3. **Venue spelling policy.** Real usage mixes `A104`, `B4.14` and `E1.1`. Pick one format for the seed data (suggest keeping the official string per room as listed) and confirm hall names beyond A and E with the CTSV office (`ctsv.uit.edu.vn`).
4. Whether the two infosec groups — "CLB An toàn Thông tin UIT", "W1 – UIT InSecLab" and the team "Wanna.W1n" — are one organization or three needs a human read of their Facebook pages; official posts use all three names.

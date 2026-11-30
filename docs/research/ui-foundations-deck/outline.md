# UI Foundations — curriculum outline (approved 2026-10-12, + DesignOps and AI workflow)

The content source for the deck in Figma and for the HTML slides later. 5 parts, 17 lessons, 141 pages (Lesson 10 expanded to 30 pages on 2026-11-30); page 1 is the
cover, page 2 the contents. Headlines are the English slide titles; "Ý chính · Minh hoạ" is the key point and the
illustration (Zen DS components and tokens). Written in Vietnamese, as agreed with the user.

**Quy ước chung:**
- **Khung và bố cục:** slide ngang 16:9. Trang nội dung theo bố cục A (Editorial split).
- **Chữ:** headline trên slide viết tiếng Anh. Keynote tiếng Việt nằm cạnh mỗi trang.
- **Nhịp mỗi bài:** trang mở bài (mục tiêu và phần việc dự án), 3–6 trang tóm ý, rồi trang bài tập. Mỗi bài tập là một mảnh của dự án cuối khoá.
- **Minh hoạ:** dựng từ component và token Zen DS.
- **Chuẩn bị chuyển HTML:** auto layout toàn bộ.

## Phần 1 · Introduction (tr. 3–9)
Trang 3 là trang mở Phần 1.

**Lesson 01 · The UI craft** (tr. 4–9). Mục tiêu: phân biệt UI/UX và các vai trò, hiểu stakeholder, biết mô hình công ty. Dự án: chọn đề tài và viết brief.

| Tr. | Headline | Ý chính · Minh hoạ |
|---|---|---|
| 4 | Drawing screens or solving problems? | Mở bài · dải component Button, Toggle, Badge, Chip |
| 5 | UI is the tip, UX is the iceberg | 5 tầng Garrett (2002), UI giữ 2 tầng trên · sơ đồ 5 tầng |
| 6 | Who does what in a product team? | 6 vai trò, mỗi vai một câu hỏi · thẻ vai trò (Badge) |
| 7 | The people at your table | PO/PM, BA, Dev, QA, Marketing/BOD/khách · sơ đồ quan hệ (Avatar) |
| 8 | Where will you work? | Agency, in-house, outsource, startup, freelance, remote · thẻ mô hình |
| 9 | Exercise: Pick your project | Brief 3 câu + 3 sản phẩm tham khảo · form Text Field + Button |

## Phần 2 · Foundations (tr. 10–61)
Trang 10 là trang mở Phần 2.

**Lesson 02 · Figma essentials** (tr. 11–17). Mục tiêu: dùng thành thạo UI3, Frame, Auto layout, Constraints, cộng tác. Dự án: tạo file dự án và moodboard.

| Tr. | Headline | Ý chính · Minh hoạ |
|---|---|---|
| 11 | Your shared workshop | Mở bài · sơ đồ cửa sổ Figma |
| 12 | UI3 in one minute | Toolbar dưới, panel trái/phải, canvas · sơ đồ UI3 có chú thích |
| 13 | Frame, group, section | Vùng chứa có layout, gom tạm, tổ chức canvas · 3 hộp so sánh |
| 14 | Auto layout: screens that stretch | Direction, gap, padding, hug/fill/fixed · Button Zen đo padding, gap |
| 15 | Constraints & resizing | Pin trái/phải/giữa/scale · khung trước và sau khi kéo giãn |
| 16 | Work together, live | Comment, version history, branching, Dev Mode · Avatar stack + Tooltip |
| 17 | Exercise: Build a card with auto layout only | Card co giãn đúng ở 3 độ rộng |

**Lesson 03 · Design process** (tr. 18–23). Mục tiêu: nắm Design Thinking, Double Diamond, đầu ra từng bước. Dự án: persona và user flow.

| Tr. | Headline | Ý chính · Minh hoạ |
|---|---|---|
| 18 | From problem to product | Mở bài |
| 19 | Design thinking in five steps | Empathize → Define → Ideate → Prototype → Test, lặp lại · vòng 5 bước |
| 20 | The double diamond | Discover, Define, Develop, Deliver (UK Design Council, 2005) · hai hình thoi |
| 21 | Every step has an output | Research → persona, IA → sitemap, wireframe, UI, prototype, handoff · Stepper Zen |
| 22 | Wireframe → mockup → prototype | 3 mức độ trung thực · 3 màn hình lo/mid/hi-fi |
| 23 | Exercise: One persona, one flow | Persona 1 trang + flow luồng chính |

**Lesson 04 · Visual principles** (bài mới, tr. 24–30). Mục tiêu: nắm hierarchy, Gestalt, căn lề, khoảng trắng, điểm nhấn. Dự án: phân tích 3 màn tham khảo.

| Tr. | Headline | Ý chính · Minh hoạ |
|---|---|---|
| 24 | How eyes read a screen | Mở bài |
| 25 | Hierarchy decides reading order | Cỡ, độ đậm, màu, vị trí, khoảng cách · card đánh số thứ tự đọc |
| 26 | Gestalt: the brain groups for you | Proximity, similarity, common region, closure, figure-ground · chấm tròn |
| 27 | Align everything to something | Đường căn, nhịp lặp, mẫu đọc F/Z · layout có đường căn |
| 28 | White space is content | Khoảng trong ≤ khoảng ngoài · card chật so với card thoáng |
| 29 | One loud thing per screen | Một CTA chính · Button Primary so với Flat |
| 30 | Exercise: Annotate three screens | Vẽ thứ tự đọc, nhóm và đường căn |

**Lesson 05 · Grid, layout & spacing** (tr. 31–36). Mục tiêu: dùng column grid, thang 4/8, breakpoint, radius. Dự án: grid và spacing scale.

| Tr. | Headline | Ý chính · Minh hoạ |
|---|---|---|
| 31 | The skeleton under every screen | Mở bài |
| 32 | Columns, gutters, margins | 12 / 8 / 4 cột · lưới phủ trang |
| 33 | A spacing scale of 4 and 8 | 4–64, token Zen Spacing · thang thanh ngang |
| 34 | Breakpoints & responsive | Window classes của Material 3 (600 / 840 / 1200 / 1600) · 3 thiết bị |
| 35 | Corners that nest | Bo ngoài = bo trong + padding · token Corner-Radius |
| 36 | Exercise: Set up your grid | Grid desktop + mobile, áp dụng vào 1 màn |

**Lesson 06 · Typography** (tr. 37–42). Mục tiêu: phân biệt typeface/font, nắm 4 thông số, type scale, đặt tên text style. Dự án: bộ text style.

| Tr. | Headline | Ý chính · Minh hoạ |
|---|---|---|
| 37 | Type is most of the interface | Mở bài, trích “Web design is 95% typography” (Reichenstein, 2006) |
| 38 | Typeface vs font | Serif, sans, mono, kiểm tra dấu tiếng Việt · mẫu chữ |
| 39 | Four numbers that matter | Cỡ chữ, line-height 1.4–1.6, tracking, 45–75 ký tự/dòng · đoạn văn có chú thích |
| 40 | Type scales | 1.125 / 1.2 / 1.25 / 1.333 · thang chữ Zen |
| 41 | Name styles by role, not size | Display, Heading, Body, Label, Caption · danh sách style Zen |
| 42 | Exercise: Your type system | Chọn font, thang chữ, 8–10 text style |

**Lesson 07 · Color & accessibility** (tr. 43–49). Mục tiêu: hiểu nhóm màu, dựng thang màu, contrast theo WCAG 2.2, light/dark. Dự án: palette và màu semantic.

| Tr. | Headline | Ý chính · Minh hoạ |
|---|---|---|
| 43 | Color carries feeling and function | Mở bài |
| 44 | The color groups of a UI | Brand, neutral, accent, semantic · swatch biến Zen |
| 45 | Build colors as scales | 10–12 bậc, HSB/OKLCH · thang Brand-Ananas 1–12 |
| 46 | Contrast by the numbers | AA 4.5:1, chữ lớn và UI 3:1, AAA 7:1, APCA · cặp màu kèm tỉ lệ |
| 47 | Never color alone | Kèm icon/chữ, ~8% nam giới mù màu đỏ–lục · Inline Message, Toast |
| 48 | Light and dark | Đổi mode qua semantic token · card light và dark |
| 49 | Exercise: Your palette | Palette + semantic + kiểm tra contrast |

**Lesson 08 · Icons, imagery, elevation & motion** (tr. 50–55). Mục tiêu: icon nhất quán, ảnh, độ nổi, chuyển động. Dự án: bộ icon và elevation.

| Tr. | Headline | Ý chính · Minh hoạ |
|---|---|---|
| 50 | Details that bring a UI to life | Mở bài |
| 51 | One icon set, one style | Line và solid, lưới 24px, có nhãn · cặp icon Zen |
| 52 | Images and aspect ratios | 1:1, 4:3, 16:9, alt text · khung Aspect-Ratio |
| 53 | Elevation means something | Level 1 card → level 4 dialog · Shadow Level 1–4 của Zen |
| 54 | Motion: fast and purposeful | 100–300 ms, easing, reduced motion · đường easing |
| 55 | Exercise: Polish one screen | Icon + elevation + 1 chuyển động |

**Lesson 09 · Platform guidelines** (bài mới, tr. 56–61). Mục tiêu: dựa vào Material 3, Apple HIG, quy ước web. Dự án: chọn nền tảng và rà lại thiết kế.

| Tr. | Headline | Ý chính · Minh hoạ |
|---|---|---|
| 56 | Don’t reinvent the wheel | Mở bài |
| 57 | Material 3 and Apple HIG | So sánh, Liquid Glass từ iOS 26 · 2 cột |
| 58 | Minimum touch targets | 44pt (Apple), 48dp (Material), tối thiểu 24px (WCAG 2.2) · ô vùng chạm |
| 59 | Familiar navigation | Tab bar 3–5 mục, sidebar, top bar · Tab Bar, Top Navigation Zen |
| 60 | Jakob’s law | Người dùng quen sản phẩm khác, giữ quy ước |
| 61 | Exercise: Platform check | Rà vùng chạm và điều hướng |

## Phần 3 · Systems (tr. 62–119)
Trang 62 là trang mở Phần 3.

**Lesson 10 · Atomic design** (tr. 63–92). Dự án: phân rã 1 màn theo 5 cấp, dựng 3 atom, 2 molecule và 1 organism. Ví dụ xuyên suốt: trang chủ một app đặt cà phê. Dàn ý chi tiết kèm sơ đồ: doc “Lesson 10 · Atomic design · Dàn ý 30 slide”.

| Tr. | Headline | Ý chính · Minh hoạ |
|---|---|---|
| 63 | Build interfaces like LEGO | Mở bài: mục tiêu, phần việc dự án · các khối ghép thành một màn |
| 64 | One product, too many buttons | Thiết kế từng trang sinh nhiều biến thể cho cùng một việc · inventory mẫu: “Mua”, “Đặt hàng”, “Thêm vào giỏ” lệch nhau |
| 65 | Design systems, not pages | “We’re not designing pages, we’re designing systems of components” (Stephen Hay, Frost dẫn trong sách) · một bộ component lắp ra 3 trang |
| 66 | Where the idea comes from | Brad Frost: blog “Atomic Web Design” (2013), sách *Atomic Design* (2016); hình ảnh hoá học · dòng thời gian |
| 67 | Five stages at a glance | Atoms → Molecules → Organisms → Templates → Pages · sơ đồ 5 khối lồng nhau |
| 68 | Atoms: the smallest useful parts | Nhỏ nhất mà còn chức năng · ví dụ gốc: label, ô nhập, nút |
| 69 | Atoms in the coffee app | Nút “Thêm vào giỏ”, icon tim, badge “Mới”, giá “45.000 ₫”, ảnh đồ uống, avatar |
| 70 | Atoms carry their states | Cỡ, cấp, trạng thái · Button Zen: XLarge đến XSmall, Primary, Accent, Secondary, Tertiary… |
| 71 | Below atoms: design tokens | Màu, spacing, bo góc, chữ; atom chỉ dùng token (Lesson 13) · `--zen-*` → Button |
| 72 | Molecules: atoms working as one | Nhóm atom cùng làm một việc · ví dụ gốc: label + ô nhập + nút = form tìm kiếm |
| 73 | Molecules in the coffee app | Thanh tìm kiếm, bộ chọn số lượng (− 1 +), dòng giá, dòng đánh giá |
| 74 | Molecules in Zen DS | Input, Search, List Item, Breadcrumbs, Pagination, Inline Message |
| 75 | One molecule, one job | Một việc, dùng lại nhiều nơi · thanh tìm kiếm ở header, trang kết quả, trạng thái rỗng |
| 76 | Organisms: sections of an interface | Một khu vực riêng · ví dụ gốc: header = logo + điều hướng chính + form tìm kiếm |
| 77 | Organisms in the coffee app | Header, thẻ sản phẩm, lưới sản phẩm, thanh tab dưới, tóm tắt giỏ hàng |
| 78 | Organisms in Zen DS | Top Navigation, Sidebar, Bottom Navigation, Dialog, Table, Empty State, Uploader |
| 79 | Molecule or organism? | Có chứa molecule khác không? Có đứng riêng thành khu vực không? Cả đội thống nhất một cách gọi · thẻ sản phẩm giữa hai cột |
| 80 | Templates: the skeleton | Bố cục và cấu trúc nội dung, chưa phải nội dung cuối · template trang chủ với nội dung giả |
| 81 | Pages: real content, real test | Bản cụ thể của template với nội dung thật, nơi kiểm tra hệ thống · trang chủ thật cạnh template Mobile List của Zen |
| 82 | Pages expose edge cases | Lỗi ở page quay về sửa atom, molecule · tên món dài, hết hàng, giỏ trống, mạng chậm |
| 83 | A mental model, not a pipeline | Không tuyến tính, đi qua lại giữa các cấp · vòng 5 cấp hai chiều |
| 84 | The part and the whole | Sửa một atom, mọi nơi đổi theo · trước và sau khi đổi bo góc Button |
| 85 | Name for the people who use it | Không bắt buộc gọi Atoms, Molecules; cốt lõi là ghép nhỏ thành lớn · cây Zen (Primitives → Foundations → Library) cạnh cây 5 cấp |
| 86 | Atomic in Figma | Variant, property, instance lồng, instance swap, frame auto layout · panel của Input Zen |
| 87 | Atomic in code | `SearchBar` ghép `Input` và `Button`; Zen: `src/components` · code và cây thư mục |
| 88 | Interface inventory | Chụp và gom mọi thành phần UI theo loại, tìm chỗ trùng (chương 4 sách) · bảng inventory app cà phê |
| 89 | Worked example: one screen, five levels | Tách trọn trang chủ app cà phê · ảnh màn hình có chú thích theo cấp |
| 90 | Common mistakes | Chia quá nhỏ, molecule ôm nhiều việc, organism gắn cứng nội dung, nhầm template với page, tranh luận về tên · 5 cặp nên/không nên |
| 91 | Is it ready to reuse? | Tên rõ, đủ variant và state, chỉ dùng token, auto layout, ghi chú cách dùng · checklist |
| 92 | Exercise: Break a screen down | Inventory 1 màn của dự án, xếp 5 cấp, dựng 3 atom + 2 molecule + 1 organism trong Figma |

**Lesson 11 · Figma for systems** (bài mới, tr. 93–98). Dự án: 5 component đầu tiên.

| Tr. | Headline | Ý chính · Minh hoạ |
|---|---|---|
| 93 | Components, variants, variables | Mở bài |
| 94 | One main, many instances | Sửa một nơi, cập nhật mọi nơi · main → instance |
| 95 | Variants and properties | Size, state, level, boolean, text, swap · lưới biến thể Button Zen |
| 96 | Variables and modes | Light/dark, brand, density · bảng biến |
| 97 | Publish a library | Publish, update, Dev Mode, Code Connect · sơ đồ |
| 98 | Exercise: Your first five components | Button, Input, Checkbox, Badge, Card |

**Lesson 12 · UI elements & patterns** (tr. 99–105). Dự án: ≥10 component và 3 pattern.

| Tr. | Headline | Ý chính · Minh hoạ |
|---|---|---|
| 99 | From buttons to patterns | Mở bài |
| 100 | Four families of components | Input, navigation, information, container · lưới component Zen |
| 101 | Every component has states | Default → error/loading · các state của Button, Text Field |
| 102 | Pattern: forms | Label trên field, lỗi dưới field, một cột · form Zen |
| 103 | Pattern: empty, error, loading | Empty State, Skeleton, Inline Message |
| 104 | Pattern: feedback | Toast, inline, dialog: khi nào dùng cái nào |
| 105 | Exercise: Library + three patterns | |

**Lesson 13 · Design tokens** (tr. 106–111). Dự án: token màu, spacing, radius.

| Tr. | Headline | Ý chính · Minh hoạ |
|---|---|---|
| 106 | One language for design and code | Mở bài |
| 107 | What is a token? | Giá trị mang tên, chuẩn W3C DTCG · hex → token → Button |
| 108 | Four tiers | Primitive → Base (brand) → Semantic (mode) → Component (theme) · chuỗi token Zen |
| 109 | Name it like a sentence | category-property-role-variant-state · giải phẫu tên token |
| 110 | From Figma to code | Variables → JSON → CSS `--zen-*`, SwiftUI, Flutter · pipeline |
| 111 | Exercise: Tokenise your foundations | |

**Lesson 14 · Design systems** (tr. 112–119). Dự án: lắp ráp một design system mini.

| Tr. | Headline | Ý chính · Minh hoạ |
|---|---|---|
| 112 | A product that serves products | Mở bài |
| 113 | Style guide, UI kit, pattern library, design system | Vòng lồng nhau |
| 114 | Anatomy of a design system file | Primitives → Foundations → Library |
| 115 | Retrofit or greenfield? Build or borrow? | MUI/Ant, Headless, tự xây · thẻ ưu/nhược |
| 116 | Six steps to build one | Audit → … → Maintain · Stepper |
| 117 | Docs and governance | Do/don't, props, a11y, changelog · trang tài liệu mẫu |
| 118 | Learn from the best | Material 3, Fluent 2, Carbon, Polaris, Atlassian, Zen DS |
| 119 | Exercise: Assemble your mini system | |

## Phần 4 · Workflow (tr. 120–135)
Trang 120 là trang mở Phần 4. Hai bài này đặt sau Systems vì hai lý do. Phải có nền tảng mới đánh giá được đầu ra của AI, và phải có design system thì AI mới có cái để đọc.

**Lesson 15 · DesignOps** (bài mới, tr. 121–128). Mục tiêu: hiểu DesignOps là gì; tổ chức file, handoff, nghi thức review; phát hành thay đổi và đo tác động. Dự án: playbook của nhóm.

| Tr. | Headline | Ý chính · Minh hoạ |
|---|---|---|
| 121 | The work around the work | Mở bài · bàn làm việc: file, lịch, checklist |
| 122 | What is DesignOps? | Điều phối con người, quy trình và tay nghề để giá trị thiết kế lớn lên cùng đội (NN/g, 2019; Merholz & Skinner, *Org Design for Design Orgs*, 2016). 3 vùng: làm cùng nhau, làm xong việc, tạo tác động · sơ đồ 3 vùng |
| 123 | One file structure for everyone | Trang bìa, trang theo trạng thái (WIP, Ready for dev, Archive), quy ước đặt tên frame và layer · cây file Figma mẫu |
| 124 | Handoff without the pain | Dev Mode, trạng thái Ready for dev, annotation, Code Connect, token · màn hình có chú thích đo |
| 125 | Rituals: critique, review, design QA | Critique trong nhóm, review với PO và dev, QA trên bản build trước khi phát hành · lịch một tuần |
| 126 | Ship changes safely | Branch → review → merge → changelog → thông báo; semver cho thư viện · dòng thời gian phát hành (Badge phiên bản) |
| 127 | Measure what design changes | HEART của Google (Rodden và cộng sự, 2010), mức dùng design system, design debt · dashboard (Progress, Badge) |
| 128 | Exercise: Write your team playbook | File mẫu + checklist handoff + changelog đầu tiên |

**Lesson 16 · AI workflow for UI design** (bài mới, tr. 129–135). Mục tiêu: biết AI giúp ở bước nào, viết prompt như một brief, dùng AI để làm prototype, nối AI với design system, kiểm tra đầu ra. Dự án: một luồng làm cùng AI, có nhật ký prompt.

| Tr. | Headline | Ý chính · Minh hoạ |
|---|---|---|
| 129 | AI is a teammate, not the designer | Mở bài |
| 130 | Where AI fits in the process | Tổng hợp research, ý tưởng, nội dung, prototype, code, QA · double diamond (Lesson 03) đánh dấu các điểm dùng AI |
| 131 | Prompt like a design brief | Vai trò, bối cảnh, ràng buộc, ví dụ, định dạng đầu ra · giải phẫu một prompt |
| 132 | From prompt to prototype | Figma Make, First Draft, công cụ prompt-to-app: dùng để khám phá, không phải bản cuối · 3 phương án sinh ra, 1 được chọn |
| 133 | Give AI your design system | MCP (chuẩn mở, Anthropic công bố năm 2024), Figma MCP server, Code Connect. Zen DS có MCP server, `AGENTS.md` và guideline máy đọc được · sơ đồ AI ↔ MCP ↔ Figma và code |
| 134 | Check everything AI makes | Thông tin bịa, a11y và contrast, “AI look” na ná nhau, bản quyền hình ảnh, không dán dữ liệu cá nhân của người dùng · checklist (Checkbox) + harness Zen |
| 135 | Exercise: One flow with AI | Nhật ký prompt, bản trước/sau, phần đã sửa và lý do |

## Phần 5 · Project (tr. 136–141)
Trang 136 là trang mở Phần 5.

**Lesson 17 · Project & showcase**

| Tr. | Headline | Ý chính · Minh hoạ |
|---|---|---|
| 137 | Your product, your system | Mở bài |
| 138 | The road so far | Mỗi bài tập là một mảnh của dự án · timeline |
| 139 | What to hand in | Foundations, ≥10 component có state, 5–8 màn, prototype, case study, playbook (Lesson 15) và nhật ký AI (Lesson 16) · checklist |
| 140 | How you’ll be graded | 4 tiêu chí, mỗi tiêu chí 25% |
| 141 | Showcase day | Trình bày 10 phút + trang kết |

So với giáo án cũ, sườn này thêm 5 bài: **Visual principles**, **Platform guidelines**, **Figma for systems**, **DesignOps**, **AI workflow for UI design**.

- Phần token (Lesson 13) là nơi duy nhất định nghĩa tầng token; Lesson 14 chỉ dẫn lại.
- Changelog xuất hiện ở hai bài nhưng không trùng nhau: Lesson 14 nói về nội dung tài liệu, Lesson 15 nói về quy trình phát hành.

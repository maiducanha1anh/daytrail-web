# DayTrail Web

Frontend React + TypeScript + Vite của DayTrail. **Hôm nay** có công việc, nhật ký, ảnh private và tổng quan ngày. **Lịch** có bốn chế độ Năm/Tháng/Tuần/Ngày cùng công việc lặp. **Hành trình** là Album ký ức chỉ dùng nhật ký cùng ảnh/chú thích nhật ký. Avatar mở **Góc của mình**, nơi người dùng chỉnh hồ sơ và ảnh riêng tư.

## Chạy trên Windows

Mở PowerShell thứ nhất cho backend:

```powershell
cd C:\daytrail-api
npm run dev
```

Kết quả mong đợi: MongoDB báo sẵn sàng với database `daytrail` và API lắng nghe tại `http://localhost:4000`.

Mở PowerShell thứ hai cho frontend:

```powershell
cd C:\daytrail-web
npm ci
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
npm run dev
```

Mở `http://localhost:5173`. `VITE_API_BASE_URL` mặc định là `http://localhost:4000`. Kết quả mong đợi:

- Khi chưa có phiên: hiển thị form đăng nhập/đăng ký.
- Khi đăng nhập thành công: hiển thị tên người dùng, công việc hôm nay và ba mục điều hướng.
- Khi bấm avatar: mở **Góc của mình**; chỉnh tên, giới thiệu, mục tiêu, avatar và tối đa bốn ảnh trang trí. Đăng xuất nằm trong trang này.
- Khi tải lại trang: `/api/auth/me` khôi phục phiên mà không hiện thoáng nội dung sai trạng thái.
- Khi đăng xuất: quay về form đăng nhập.
- Trong **Lịch**: chuyển giữa Năm/Tháng/Tuần/Ngày; tạo công việc một lần hoặc lặp ngày/tuần/tháng; sửa, chuyển ngày và xóa đúng một lần thực hiện.
- Trong **Hôm nay**: mở chi tiết để lưu note và đánh dấu hoàn thành; tổng quan cập nhật theo dữ liệu backend.
- Trong **Hôm nay** hoặc chế độ **Ngày** của Lịch: viết, sửa và xóa nhật ký theo ngày. DayTrail không tự lưu; khi đổi màn hình với bản nháp chưa lưu, ứng dụng hỏi lưu, bỏ thay đổi hoặc tiếp tục chỉnh.
- App mở lên bằng dữ liệu lần trước rồi tự cập nhật (`src/kept.ts`; trên web chỉ giữ trong lúc trang đang mở). Ảnh tải một lần dùng cho mọi màn (`src/features/media/images.ts`).
- **Khoảnh khắc** xem theo **Từng ngày** (mỗi ngày tối đa 6 ô, bấm +số để mở hết) hoặc **Cả tháng** (mỗi ngày một ảnh đại diện).
- Khi mất mạng: bấm **Lưu nhật ký** sẽ giữ nội dung trên máy và tự gửi khi có mạng lại. Nếu ngày đó đã được sửa ở nơi khác, DayTrail cho đối chiếu hai bản trước khi gửi.
- Chọn **Tâm trạng** ngay trên nhật ký; Lịch tháng hiện khuôn mặt của từng ngày và tổng số ngày mỗi loại.
- Nút kính lúp tìm trong nhật ký và công việc; gõ không dấu vẫn tìm được chữ có dấu.
- **Ngày này trước đây** ở Hôm nay hiện lại nhật ký và ảnh cùng ngày của tháng trước, sáu tháng trước và các năm trước.
- **Góc của mình › Cài đặt › Giao diện**: theo máy, sáng hoặc tối. Màu tối được `dark-theme.ts` tính từ màu sáng lúc build, nên chỉ cần viết CSS cho giao diện sáng.
- Trên app: **Khóa ứng dụng** bằng Face ID, vân tay hoặc mật mã máy.

Nếu frontend báo mất kết nối, mở `http://localhost:4000/api/health` và `http://localhost:4000/api/ready`. Header chỉ hiện **Dữ liệu sẵn sàng** khi cả API và MongoDB đều hoạt động; **Dữ liệu gián đoạn** nghĩa API còn chạy nhưng `/ready` đang 503. Nếu một endpoint không trả HTTP 200, xử lý backend theo `C:\daytrail-api\docs\OPERATIONS.md` trước.

## App Android

App dùng lại toàn bộ giao diện web, đóng gói bằng Capacitor trong thư mục `android`. App có nút chụp ở chính giữa thanh dưới để lưu **Khoảnh khắc** trong ngày (chạm để chụp, giữ để quay tối đa 5 giây), nút **Chụp ảnh** trong nhật ký và công việc, **Cài đặt thông báo** trong **Góc của mình > Cài đặt**, thanh chuyển mục ở đáy màn hình, ô tích xong công việc ngay trong danh sách, và giữ phiên đăng nhập trong kho khóa của Android (backend trả token riêng cho app, trình duyệt vẫn dùng cookie `HttpOnly`).

**Cài đặt thông báo** chỉnh giờ và tiếng cho nhắc công việc và nhắc viết nhật ký, lưu riêng trên từng máy. Hai file chuông nằm ở `public/` cho iPhone và `android/app/src/main/res/raw/` cho Android, phải giống nhau. Tiếng **Báo thức** dùng báo thức thật của iPhone từ iOS 26 (`ios/App/App/DayTrailAlarmPlugin.swift`), kêu cả khi máy im lặng; máy khác dùng thông báo với chuông dài 28 giây.

Mỗi việc được nhắc trước giờ bắt đầu và nhắc thêm lần nữa khi đến giờ (tắt được). Trên lời nhắc có nút **Xong việc này** và **Nhắc lại sau 10 phút**. Điện thoại tự giữ các lời nhắc trong 7 ngày tới, tối đa 60 lời nhắc, nên app đóng vẫn báo; việc tạo ở máy khác được đặt lời nhắc khi mở app.

**Tiện ích Việc tiếp theo** cho màn hình chính iPhone (iOS 17 trở lên) nằm ở `ios/App/DayTrailWidget`. App gửi việc của 7 ngày tới qua `src/native/widget.ts`, lưu trong Keychain vì chữ ký Apple ID miễn phí không có App Group. GitHub Actions tạo thêm một IPA không có tiện ích, dùng khi máy không cài được bản đầy đủ.

Cần Android Studio. Đóng gói bản thử:

```powershell
npm run app:sync
$env:JAVA_HOME = "C:\Program Files\Android\Android Studio\jbr"
cd android
.\gradlew.bat assembleDebug
```

File cài nằm tại `android\app\build\outputs\apk\debug\app-debug.apk`. Lần đầu Gradle tự tải JDK 21 và Android SDK 36.

Địa chỉ backend được ghi cứng vào app lúc build. `npm run app:sync` lấy địa chỉ online trong `.env.app`, nên app chạy được ở mọi nơi có mạng. Đổi giao diện hoặc đổi địa chỉ thì phải build và cài lại app.

Render gói miễn phí ngủ sau 15 phút không ai dùng. App tự gọi backend dậy và hiện thông báo chờ, thường khoảng một phút.

Để thử với backend trên máy, dùng `npm run app:sync:local` (lấy `VITE_API_BASE_URL` trong `.env`), cắm cáp hoặc mở máy ảo, rồi nối cổng sau mỗi lần cắm:

```powershell
adb reverse tcp:4000 tcp:4000
```

Bản phát hành cần khóa ký riêng, hiện chưa tạo.

## App iPhone

Bản iPhone nằm trong thư mục `ios` và dùng chung giao diện. Build cần máy Mac, nên GitHub Actions build giúp ra file `.ipa` chưa ký; bạn ký bằng Apple ID miễn phí qua **Sideloadly** trên Windows. Bản iPhone chưa được thử trên máy thật.

**Lấy file `.ipa`**

1. Mở repo `daytrail-web` trên GitHub, đăng nhập, chọn **Actions**, rồi **iOS unsigned IPA**.
2. Mở lần chạy mới nhất có dấu tích xanh. Mỗi lần giao diện trên `main` thay đổi, GitHub tự build; muốn build ngay thì bấm **Run workflow**.
3. Kéo xuống **Artifacts**, tải `DayTrail-unsigned-ipa` rồi giải nén. File chỉ được giữ 14 ngày.

**Cài lên iPhone**

1. Cài **iTunes** bản tải từ trang Apple (không lấy bản Microsoft Store) và **Sideloadly** từ `https://sideloadly.io`.
2. Cắm iPhone, mở khóa máy, bấm **Tin cậy**.
3. Mở Sideloadly, kéo file `.ipa` vào, nhập Apple ID (nên dùng một Apple ID phụ), bấm **Start** và đợi đến khi báo **Done**.
4. Trên iPhone, vào **Cài đặt → Quyền riêng tư & Bảo mật → Chế độ nhà phát triển**, bật lên và khởi động lại máy. Mục này chỉ hiện sau khi đã cài app.
5. Vào **Cài đặt → Cài đặt chung → VPN & Quản lý thiết bị**, chọn Apple ID của bạn và bấm **Tin cậy**.

Với Apple ID miễn phí, app hết hạn sau 7 ngày và mỗi Apple ID chỉ có tối đa 3 app tự ký. Khi hết hạn, cắm cáp và cài đè lại bằng cùng Apple ID, không xóa app trước.

## Kiểm tra source

Trong PowerShell tại `C:\daytrail-web`, chạy:

```powershell
npm run typecheck
npm run lint
npm run build
```

Kết quả mong đợi: cả ba lệnh kết thúc với exit code 0 và Vite tạo thư mục `dist`. Không commit `dist`.

Kết quả nghiệm thu chặng 2B: Codex đã chạy lại cả ba lệnh và kiểm tra Chrome headless với backend riêng cổng 4013, frontend riêng cổng 5174 và database `daytrail_test`. Luồng công việc, khôi phục phiên, xử lý HTTP 503 và responsive 390/1440 px đều PASS; dữ liệu test đã được dọn theo marker riêng.

Kết quả kiểm chứng chặng 3A: Codex chạy `typecheck`, `lint`, `build` đều PASS. Chrome headless dùng backend/frontend riêng tại cổng 4014/5175 và `daytrail_test`: bốn chế độ Lịch, ngày nhuận, tuần giao năm, bảo vệ note chưa lưu, lỗi 503/thử lại, reload phiên và responsive 360/390/1440 px đều PASS; Console/runtime có 0 lỗi. Chặng đã được người dùng duyệt.

Kết quả kiểm chứng chặng 3B.2: frontend `typecheck`, `lint`, `build` PASS. Chrome headless dùng backend/frontend riêng tại 4015/5176 và `daytrail_test`: tạo một lần, lặp ngày/tuần/tháng, ngày 31, thao tác một lần, dừng từ lần đã chuyển ngày, bảo vệ note khi HTTP 503, reload không sinh trùng và responsive 360/390/1440 px đều PASS; runtime exception có 0. Dữ liệu và tiến trình test đã được dọn.

Kết quả nghiệm thu chặng 4B: frontend `typecheck`, `lint`, `build` PASS. Codex đã kiểm tra Chrome headless với backend riêng cổng `4017`, frontend riêng cổng `5177` và database thật `daytrail_test`: tạo/đọc/sửa/reload/xóa, đồng bộ Hôm nay–Lịch, bảo vệ ba lựa chọn bản nháp, xung đột hai tab, 401, cách ly tài khoản, HTTP 503/lỗi mạng, hồi quy công việc/công việc lặp và responsive 360/390/1440 px đều PASS; runtime exception có 0. Người dùng đã thử giao diện và duyệt; thay đổi đã push. Backend ảnh riêng tư 4C.1 đã được duyệt. Giao diện ảnh 4C.2 đã đạt kiểm chứng kỹ thuật với MongoDB/R2 thật trên môi trường test, frontend `typecheck`/`lint`/`build` PASS và backend 46/46 test PASS. Người dùng đã thử trên máy tính và duyệt giao diện 4C.2 cùng lượt tinh gọn UI. Kiểm thử trên điện thoại thật và chất lượng cảm quan của ảnh chụp điện thoại vẫn chưa được thực hiện, là mục bắt buộc trước phát hành.

Kết quả kỹ thuật chặng 5 Album ký ức: frontend/backend `typecheck`, `lint`, `build` PASS; toàn bộ backend test **54/54 PASS**. Chrome headless dùng backend/frontend riêng `4022`/`5182`, `daytrail_test` và `daytrail-media-test`: Năm/Tháng/Tuần/Ngày, highlight journal, tiêu đề/bìa tháng, danh sách phân trang, giai đoạn và responsive 1440/768/390/360 px PASS. Trang Năm không tải ảnh full, task không rò vào Album và sau đăng nhập không có lỗi Console/runtime/Network. Đây là viewport mô phỏng, không thay checklist điện thoại thật trước phát hành.

Kết quả kỹ thuật lượt giao diện tham chiếu và **Góc của mình**: frontend/backend `typecheck`, `lint`, `build` PASS; toàn bộ backend test **59/59 PASS**. Chrome headless kiểm tra 360/390/768/1024/1440 px, 0 tràn ngang, 0 runtime exception, lưu/reload hồ sơ, guard bản nháp, cách ly hai tài khoản và không lưu token/bản nháp trong Web Storage. Đây vẫn là kiểm thử trình duyệt mô phỏng; điện thoại thật chưa PASS.

Người dùng đã duyệt giao diện hiện tại trên máy tính; các luồng chính đã được kiểm chứng tích hợp thật trên `daytrail_test` và `daytrail-media-test`. Chặng 6C đã hoàn tất quên/đặt lại mật khẩu, đổi mật khẩu và xác minh email. Ngày 12/10/2026, người dùng tự thử và duyệt cả ba luồng bằng backend thật, `daytrail_test` và Mailpit SMTP cục bộ. Đây không phải bằng chứng gửi email Internet hoặc production. Phiên bản hiện tại chưa deploy hoặc được xác nhận sẵn sàng phát hành công khai.

Trước khi phát hành, thực hiện đầy đủ [checklist nghiệm thu V1](docs/RELEASE_CHECKLIST.md). Điện thoại thật, ảnh chụp điện thoại, backup/restore và production smoke test hiện chưa PASS.

## Kiểm tra thủ công luồng tài khoản và công việc

Trong trình duyệt tại `http://localhost:5173`:

1. Đăng ký bằng tên, email và mật khẩu hợp lệ; kết quả mong đợi là chuyển về đăng nhập, điền sẵn email và xóa mật khẩu.
2. Đăng nhập; tải lại trang để kiểm tra phiên vẫn còn.
3. Mở **Lịch**, chọn hôm nay và tạo một công việc. Kết quả mong đợi: công việc xuất hiện đúng ngày; form không có note hoặc trạng thái hoàn thành.
4. Mở chi tiết công việc, nhập note rồi tích hoàn thành. Tải lại trang; note và trạng thái phải còn nguyên.
5. Thử bỏ hoàn thành, sửa, chuyển ngày và xóa. Danh sách cùng tổng quan phải cập nhật sau khi backend xác nhận.
6. Nhập note nhưng chưa lưu rồi đóng chi tiết hoặc đổi ngày. DayTrail phải cho chọn lưu, bỏ thay đổi hoặc tiếp tục chỉnh.
7. Thu trình duyệt về khoảng 390 px và mở chi tiết. Trang không được tràn ngang; nội dung dialog cuộn được và các nút vẫn thao tác được.
8. Đăng xuất rồi đăng nhập tài khoản khác. Công việc của tài khoản trước không được xuất hiện.
9. Mở DevTools → Application: không được có token hoặc mật khẩu trong Local Storage/Session Storage. Cookie phiên là `HttpOnly` nên JavaScript không đọc được.
10. Trong **Lịch**, thử Năm/Tháng/Tuần/Ngày; dùng nút trước/sau và **Hôm nay**. Trên điện thoại, lịch chọn ngày phải mở/thu được và Tuần phải chuyển thành danh sách dọc.
11. Ở đăng nhập, chọn **Quên mật khẩu**, nhập email rồi kiểm tra thông báo không tiết lộ tài khoản có tồn tại. Mở link email, đặt mật khẩu mới và xác nhận mật khẩu cũ không còn đăng nhập được.
12. Trong **Góc của mình → Tài khoản**, gửi email xác minh và đổi mật khẩu. Sau khi đổi, mọi phiên phải bị thu hồi và DayTrail yêu cầu đăng nhập lại.
13. Mở link xác minh/đặt lại ở cùng tab và tab mới. Token phải biến mất khỏi thanh địa chỉ sau khi ứng dụng đọc, không xuất hiện trong Local Storage/Session Storage.
14. Chọn tháng 2 của năm nhuận và một tuần giao năm; ngày phải đúng, trang không tràn ngang. Ngày không có việc không được hiển thị 100% hoàn thành.
15. Tạo chuỗi ngày, tuần nhiều thứ và tháng. Kiểm tra ngày kết thúc bắt buộc; chuỗi tháng ngày 31 phải bỏ qua tháng không có ngày 31.
16. Mở một lần lặp để sửa/chuyển/xóa riêng lần đó. Mở chi tiết, kiểm tra thông tin chuỗi rồi chọn **Dừng lặp**; kết quả phải báo số lần loại bỏ và giữ lại.
17. Viết nhật ký trong **Hôm nay**, lưu rồi mở đúng ngày đó ở **Lịch → Ngày**. Sửa và tải lại trang; nội dung, xuống dòng và khoảng trắng phải còn nguyên.
18. Sửa nhật ký nhưng chưa lưu rồi đổi ngày/tab hoặc đăng xuất. Kiểm tra đủ ba lựa chọn: **Lưu và tiếp tục**, **Bỏ thay đổi**, **Tiếp tục chỉnh**.
19. Mở cùng ngày ở hai tab, lưu thay đổi ở tab thứ nhất rồi lưu bản cũ ở tab thứ hai. Tab thứ hai phải giữ bản nháp, báo xung đột và cho đối chiếu bản mới nhất; không tự ghi đè.

Nếu gặp lỗi, mở DevTools → Network, kiểm tra request `/api/auth/*` hoặc `/api/tasks*` và đối chiếu mã HTTP với [hợp đồng API](docs/API_CONTRACT.md). Không sao chép cookie hoặc thông tin đăng nhập khi gửi log hỗ trợ.

## Tài liệu

- [Đặc tả sản phẩm](docs/PRODUCT_SPEC.md)
- [Lộ trình](docs/ROADMAP.md)
- [Hợp đồng API](docs/API_CONTRACT.md)
- [Tiến độ và bằng chứng kiểm tra](docs/PROGRESS.md)
- [Chuẩn bị bản thử trên Render](docs/RENDER_PREVIEW.md)
- [Nguồn và giấy phép font tự phục vụ](src/assets/fonts/README.md)

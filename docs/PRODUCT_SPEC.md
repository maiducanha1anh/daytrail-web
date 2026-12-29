# DayTrail — Đặc tả sản phẩm

DayTrail là ứng dụng quản lý công việc cá nhân kết hợp nhật ký, dùng trên máy tính và điện thoại. Frontend và backend tách riêng; dữ liệu MongoDB được phân tách theo tài khoản. Ảnh dùng Cloudflare R2 private bucket; MongoDB chỉ lưu metadata và khóa file. Backend 4C.1 và frontend ảnh 4C.2 đã được duyệt; người dùng đã thử giao diện 4C.2 trên máy tính. Kiểm thử điện thoại thật và chất lượng ảnh chụp điện thoại là mục bắt buộc trước phát hành, hiện chưa được xác nhận.

## Hôm nay

Màn hình gồm danh sách công việc, nhật ký ngày và tổng quan ngày. Mỗi công việc hiển thị trạng thái, có thao tác sửa, xóa, chuyển ngày và bảng chi tiết gồm thông tin, note, ảnh và ô hoàn thành.

Note công việc là nội dung riêng với mô tả kế hoạch và được chỉnh từ chi tiết công việc, kể cả trước khi hoàn thành. Note và ảnh của công việc cũ được xem lại từ chính chi tiết công việc ở ngày đó. Không tạo công việc trực tiếp tại màn hình Hôm nay.

Nhật ký ngày độc lập với công việc. Ngày không có công việc vẫn viết được nhật ký. Giao diện văn bản dùng chung giữa Hôm nay và chế độ Ngày của Lịch, bảo vệ bản nháp chưa lưu và không tự ghi đè khi hai tab xung đột. Giao diện nhiều ảnh và chú thích từng ảnh của 4C.2 đã được kiểm chứng kỹ thuật và người dùng duyệt trên máy tính.

## Khoảnh khắc

Khoảnh khắc là ảnh chụp những gì trải qua trong ngày, tách riêng với nhật ký: chụp ảnh không tạo hay sửa nhật ký. Ảnh khoảnh khắc xuất hiện trong Hành trình cùng nhật ký của ngày đó. Mỗi ảnh có giờ chụp và chú thích tùy chọn, xếp theo ngày, tối đa 24 ảnh mỗi ngày. App Android có nút chụp ở chính giữa thanh dưới, dùng được từ mọi màn hình; web thêm ảnh từ máy.

## Lịch

Lịch là nơi tạo công việc cho ngày đang chọn. Form gồm tên, giờ bắt đầu, giờ kết thúc, mức ưu tiên, nhóm, mô tả và quy tắc lặp; ngày được lấy từ lịch. Có chế độ năm, tháng, tuần, ngày và giao diện riêng phù hợp desktop/mobile.

- Năm: hiển thị 12 tháng và đánh dấu ngày có dữ liệu.
- Tháng: mỗi ô ngày hiển thị ảnh đại diện lấy từ Khoảnh khắc của ngày đó cùng số việc đã xong và phần trăm; ngày chưa tới ghi số việc; ngày có ảnh mà chưa có công việc ghi "0 việc". Mặc định là ảnh đầu tiên; người dùng chọn ảnh khác hoặc thêm ảnh cho ngày đã qua trong phần Ngày đã chọn.
- Tuần: hiển thị công việc cùng trạng thái.
- Ngày: hiển thị chi tiết công việc, ghi chú, ảnh và nhật ký.

Ngày không có công việc không được tính là 0% hoàn thành.

Lặp lại V1 gồm: không lặp, hằng ngày, hằng tuần chọn nhiều thứ và hằng tháng cùng ngày trong tháng. Chuỗi bắt buộc ngày kết thúc, tối đa 366 ngày; tháng thiếu ngày tương ứng thì bỏ qua. Mỗi lần xuất hiện có trạng thái, ghi chú và ảnh riêng. Chuyển ngày giữ dữ liệu và liên kết ngày dự kiến ban đầu. Dừng chuỗi từ một ngày sẽ giữ lịch sử đã hoàn thành/có note/có ảnh và xóa phần tương lai chưa có dữ liệu. Chưa hỗ trợ sửa hàng loạt quy tắc chuỗi.

App Android nhắc trước giờ bắt đầu của các việc chưa xong trong 7 ngày tới, mặc định trước 10 phút; mỗi điện thoại tự chọn thời điểm hoặc tắt trong Góc của mình. Lời nhắc do điện thoại tự báo, được cập nhật khi công việc thay đổi trong app hoặc khi mở lại app, và bị xóa khi đăng xuất. Web chưa có nhắc giờ.

## Hành trình

Hành trình là Album ký ức chỉ đọc nhật ký ngày, ảnh/chú thích của nhật ký và ảnh Khoảnh khắc từ dữ liệu gốc. Ngày chỉ có ảnh Khoảnh khắc vẫn có mặt; trong một ngày, ảnh nhật ký đứng trước ảnh Khoảnh khắc. Task, trạng thái, note và ảnh task không xuất hiện trong Album hoặc bộ chọn bìa. Highlight task cũ được giữ tương thích trong database nhưng không hiển thị và không bị xóa hàng loạt.

- Năm có tối đa 12 thẻ tháng gọn. Tháng có bìa/đoạn trích và tối đa 6 ngày xem trước; danh sách đầy đủ được phân trang. Tuần hiển thị các ngày có nội dung; Ngày đọc đầy đủ nhật ký, ảnh, chú thích và dẫn về editor hiện có.
- Sáu ngày xem trước ưu tiên nhật ký nổi bật, sau đó phân bố ổn định theo thời gian và cuối cùng sắp tăng dần. Không chọn ngẫu nhiên hoặc lặp ngày.
- Bìa tháng chỉ tham chiếu ảnh nhật ký hoặc ảnh Khoảnh khắc hợp lệ trong tháng. Nếu không chọn thủ công, hệ thống ưu tiên ảnh của ngày nổi bật rồi ảnh đầu tiên theo thứ tự ổn định; không có ảnh thì dùng đoạn trích nguyên văn. Tiêu đề tùy chọn tối đa 100 ký tự, mặc định là tên tháng.
- Một giai đoạn cá nhân gồm tên, khoảng ngày, ảnh bìa tùy chọn (ảnh nhật ký hoặc Khoảnh khắc), lời giới thiệu và tổng kết. Nội dung được phân trang và giai đoạn dài hơn 366 ngày vẫn mở được. Xóa thiết lập album/giai đoạn không xóa nhật ký hoặc ảnh nguồn.

Video hồi tưởng và chia sẻ hành trình nằm sau V1.

## Tài khoản và dữ liệu

Sản phẩm hỗ trợ đăng ký, đăng nhập, đăng xuất, khôi phục phiên, quên/đặt lại/đổi mật khẩu và xác minh email. Mật khẩu phải được hash bằng thuật toán chuyên dụng; phiên phải an toàn; backend kiểm tra quyền sở hữu trên mỗi tài nguyên. Không lưu token đăng nhập hoặc token hành động trong `localStorage`/`sessionStorage`. Link đặt lại có hiệu lực 30 phút, link xác minh có hiệu lực 24 giờ và chỉ được tiêu thụ bằng thao tác POST rõ ràng.

**Góc của mình** là hồ sơ riêng tư của tài khoản: tên hiển thị tối đa 80 ký tự, câu giới thiệu 160 ký tự, lời giới thiệu 3.000 ký tự, điều đang hướng tới 2.000 ký tự, một avatar và tối đa bốn ảnh trang trí. Mỗi ảnh trang trí có chú thích tối đa 200 ký tự. Ảnh hồ sơ dùng chung pipeline private JPEG/PNG/WebP tĩnh tối đa 8 MiB, nhưng tách khỏi ảnh task/journal và không xuất hiện trong Album ký ức. Hồ sơ lưu thủ công, có version chống ghi đè hai tab và guard khi rời trang; bản nháp không nằm trong Web Storage.

Nhật ký và ảnh mặc định là riêng tư. Ảnh không dùng URL public dài hạn; backend kiểm tra session/chủ sở hữu trước khi xem và chỉ khóa backend được truy cập object storage. Ngày cá nhân dùng múi giờ `Asia/Ho_Chi_Minh`, phân biệt ngày lịch, giờ địa phương và timestamp. DayTrail tiếp tục lưu thủ công và bảo vệ bản nháp. Thùng rác được hoãn sau V1; backup/restore vẫn là điều kiện trước phát hành.

## Trạng thái triển khai

- Chặng 0 và kết nối MongoDB của chặng 1A đã nghiệm thu.
- Backend đăng ký, đăng nhập và quản lý phiên của chặng 1B.1 đã nghiệm thu.
- Giao diện đăng ký, đăng nhập, khôi phục phiên và đăng xuất của chặng 1B.2 đã nghiệm thu.
- Backend công việc một lần theo ngày của chặng 2A đã được triển khai, kiểm chứng và nghiệm thu.
- Giao diện công việc trong Hôm nay và lập kế hoạch cơ bản trong Lịch của chặng 2B đã được triển khai, kiểm chứng và nghiệm thu.
- Bốn chế độ Lịch Năm/Tháng/Tuần/Ngày của chặng 3A đã được triển khai, kiểm chứng và người dùng duyệt.
- Backend công việc lặp hữu hạn của chặng 3B.1 và giao diện tạo, nhận biết, thao tác một lần, dừng chuỗi của chặng 3B.2 đã được kiểm chứng và người dùng duyệt. Chặng 3B hoàn tất trong phạm vi V1 đã thống nhất; chưa hỗ trợ sửa hàng loạt quy tắc chuỗi.
- Backend nhật ký văn bản theo ngày của chặng 4A đã được Codex kiểm chứng và người dùng duyệt về backend.
- Giao diện nhật ký văn bản chặng 4B đã được kiểm chứng và người dùng duyệt. Backend ảnh 4C.1 có 46/46 test PASS và được người dùng duyệt. Giao diện ảnh 4C.2 đã đạt kiểm chứng kỹ thuật với backend/R2 test thật; người dùng đã thử trên máy tính và duyệt 4C.2 cùng lượt tinh gọn UI. Chặng 4C hoàn tất trong phạm vi nghiệm thu hiện tại. Kiểm thử điện thoại thật và chất lượng ảnh chụp điện thoại chưa PASS, phải hoàn thành trước phát hành.
- Chặng 5 đã được thiết kế lại thành Album ký ức, đạt kiểm chứng kỹ thuật và được người dùng thử/duyệt trên máy tính: bốn chế độ, highlight nhật ký, thiết lập album tháng và CRUD giai đoạn. Không bao gồm task, hồ sơ, video, chia sẻ hoặc AI; điện thoại thật vẫn chưa kiểm tra.
- Lượt đồng bộ giao diện tham chiếu, **Góc của mình**, typography và phần minh họa đăng nhập/đăng ký đã được triển khai, kiểm chứng tích hợp với backend/database/R2 thật và được người dùng duyệt trên máy tính. Hồ sơ dùng ảnh private tách khỏi Album; điện thoại thật vẫn chưa kiểm tra.
- Chặng 6C đã hoàn tất quên/đặt lại mật khẩu, đổi mật khẩu và xác minh email. Người dùng đã tự thử và duyệt ba luồng trên backend thật, `daytrail_test` và Mailpit SMTP cục bộ. Gửi email qua SMTP Internet, email client thật và production vẫn chưa kiểm chứng.

Chi tiết bằng chứng nằm trong [PROGRESS.md](PROGRESS.md); thứ tự triển khai nằm trong [ROADMAP.md](ROADMAP.md).

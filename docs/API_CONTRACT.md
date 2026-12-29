# Hợp đồng DayTrail API

Base URL local mặc định: `http://localhost:4000`.

## Quy ước chung

- Frontend gửi cookie bằng `credentials: "include"`.
- CORS (quy tắc cho phép frontend khác origin gọi API) chỉ cho phép đúng `FRONTEND_ORIGIN` và bật `Access-Control-Allow-Credentials`; không dùng wildcard.
- Mỗi `POST /api/auth/*` bắt buộc có `Content-Type: application/json`.
- CSRF là kiểu tấn công lợi dụng cookie của người dùng để gửi request ngoài ý muốn. Backend giảm rủi ro bằng cách yêu cầu header `Origin` khớp chính xác `FRONTEND_ORIGIN`. Origin sai trả HTTP 403.
- Client CLI hoặc test không có `Origin` được phép nếu gửi JSON. Request có `Sec-Fetch-Site: cross-site` nhưng không có `Origin` vẫn bị từ chối.
- Response lỗi có dạng `{ "error": "..." }` và không chứa mật khẩu, `passwordHash`, session token hoặc cookie.

## Trạng thái dịch vụ

### `GET /api/health`

HTTP 200 khi tiến trình API hoạt động. Endpoint không phụ thuộc MongoDB.

```json
{ "status": "ok", "service": "daytrail-api" }
```

### `GET /api/ready`

Backend ping MongoDB với timeout hữu hạn.

- HTTP 200: `{ "status": "ready" }`
- HTTP 503: `{ "status": "not_ready" }`

Response không chứa URI, hostname, username, mật khẩu hoặc thông tin nội bộ của Atlas.

## Quy tắc dữ liệu tài khoản

- Email được `trim` và chuyển thành chữ thường.
- Tên hiển thị được `trim`, dài từ 1 đến 80 ký tự.
- Mật khẩu không được `trim` hoặc cắt ngầm: tối thiểu 12 ký tự, tối đa 72 byte UTF-8. Vi phạm trả HTTP 400.
- User công khai gồm `id`, `displayName`, `email`, `emailVerifiedAt`, `createdAt`, `updatedAt`. `emailVerifiedAt` là timestamp hoặc `null`; tài khoản cũ chưa có trường này vẫn đăng nhập được và được coi là chưa xác minh.
- Register và login có rate limit (giới hạn số request). Vượt giới hạn trả HTTP 429.

## `POST /api/auth/register`

Tạo tài khoản và không tự đăng nhập.

```json
{
  "displayName": "Nguyễn Văn A",
  "email": "user@example.com",
  "password": "<mat-khau-hop-le>"
}
```

- HTTP 201: `{ "user": { ... }, "verificationEmailSent": true|false }`; không có `Set-Cookie`. Đăng ký vẫn thành công nếu SMTP gián đoạn; người dùng có thể đăng nhập rồi gửi lại email xác minh.
- HTTP 400: dữ liệu không hợp lệ.
- HTTP 409: email đã được sử dụng, kể cả khi hai request đồng thời.
- HTTP 403/415/429: Origin sai, body không phải JSON hoặc vượt giới hạn request.

## `POST /api/auth/login`

```json
{
  "email": "user@example.com",
  "password": "<mat-khau>"
}
```

- HTTP 200: `{ "user": { ... } }` và đặt cookie phiên.
- Email không tồn tại và mật khẩu sai cùng trả HTTP 401 với thông báo `Email hoặc mật khẩu không đúng.`
- HTTP 403/415/429 có ý nghĩa như endpoint register.

Cookie phiên có tên `daytrail_session`, dùng `HttpOnly`, `SameSite=Lax`, `Path=/` và mặc định hết hạn sau 7 ngày. Cookie có `Secure` khi `NODE_ENV=production`; development qua localhost HTTP không đặt `Secure`. Token thật chỉ nằm trong cookie; MongoDB chỉ lưu SHA-256 của token, `userId` và `expiresAt`.

## `GET /api/auth/me`

- HTTP 200: `{ "user": { ... } }` khi cookie trỏ đến session còn hạn.
- HTTP 401: thiếu/sai cookie, session hết hạn hoặc bị thu hồi, hay user không còn tồn tại.
- API kiểm tra `expiresAt` ở mỗi request; TTL index chỉ hỗ trợ dọn document hết hạn.

## `POST /api/auth/logout`

Gửi JSON, có thể là `{}`. API xóa session hiện tại nếu có, xóa cookie và trả HTTP 204. Gọi lại với cookie cũ vẫn trả HTTP 204; cookie/token cũ không thể dùng lại cho `/api/auth/me`.

## Vòng đời mật khẩu và xác minh email

Token hành động được tạo ngẫu nhiên bằng bộ sinh mật mã. MongoDB chỉ lưu SHA-256 của token, mục đích, user, email và thời hạn; token đặt lại mật khẩu không dùng được cho xác minh email và ngược lại. Response dùng `Cache-Control: no-store`, không trả token, cookie hoặc hash. Mọi request `POST` vẫn phải là JSON và qua kiểm tra Origin/rate limit như các API auth khác.

### `POST /api/auth/password-reset/request`

Body:

```json
{ "email": "user@example.com" }
```

Luôn trả HTTP 202 cùng một thông báo trung lập, bất kể email có tồn tại hoặc SMTP gửi lỗi:

```json
{ "message": "Nếu email này có tài khoản, bạn sẽ nhận được hướng dẫn đặt lại mật khẩu." }
```

Mỗi IP + email chuẩn hóa có cooldown mặc định 60 giây; gửi quá nhanh trả HTTP 429. Link hợp lệ 30 phút. API không đưa email có/không có tài khoản vào response.

### `POST /api/auth/password-reset/confirm`

```json
{
  "token": "<token-trong-link-email>",
  "newPassword": "<mat-khau-moi>"
}
```

- HTTP 200 khi token đúng mục đích, còn hạn và chưa dùng. Backend đổi mật khẩu trong transaction, tăng phiên bản thông tin đăng nhập, thu hồi mọi session và token reset còn lại rồi xóa cookie hiện tại.
- Mỗi token chỉ dùng một lần; hai request đồng thời chỉ có một request thành công. Token sai/hết hạn/đã dùng trả HTTP 400 với `code="TOKEN_INVALID_OR_EXPIRED"`.
- Đặt lại mật khẩu không tự xác minh email và không tự đăng nhập. Email thông báo đổi mật khẩu gửi sau transaction; lỗi gửi thông báo không hoàn tác mật khẩu đã đổi.

### `POST /api/auth/password/change`

Yêu cầu session hợp lệ.

```json
{
  "currentPassword": "<mat-khau-hien-tai>",
  "newPassword": "<mat-khau-moi>"
}
```

Mật khẩu hiện tại phải đúng, mật khẩu mới phải khác và tuân thủ giới hạn chung. Thành công HTTP 200, thu hồi mọi session trên mọi thiết bị và yêu cầu đăng nhập lại. Sai mật khẩu hiện tại trả HTTP 400; thay đổi đồng thời làm thông tin đăng nhập không còn mới nhất trả HTTP 409.

### `POST /api/auth/email-verification/resend`

Yêu cầu session hợp lệ, body `{}`. Email đã xác minh trả HTTP 200 mà không gửi thêm. Email chưa xác minh được gửi link mới hợp lệ 24 giờ; cooldown mặc định 60 giây, vượt ngưỡng trả HTTP 429. Nếu SMTP lỗi, HTTP 503 và link đã gửi thành công trước đó vẫn dùng được.

### `POST /api/auth/email-verification/confirm`

```json
{ "token": "<token-trong-link-email>" }
```

Chỉ `POST` mới tiêu thụ token; mở hoặc preview URL không xác minh. Endpoint không yêu cầu đăng nhập, không đặt cookie và không chuyển tài khoản hiện đang đăng nhập. Thành công HTTP 200; token sai/hết hạn/đã dùng trả HTTP 400 với `code="TOKEN_INVALID_OR_EXPIRED"`. Xác minh chỉ cập nhật đúng user/email gắn với token.

Hướng dẫn chạy thử bằng PowerShell nằm trong `C:\daytrail-api\README.md`.

## Công việc theo ngày và chuỗi lặp

Mọi endpoint dưới `/api/tasks` yêu cầu cookie phiên hợp lệ. Thiếu hoặc hết phiên trả HTTP 401. ID sai định dạng trả HTTP 400; công việc không tồn tại hoặc thuộc user khác trả HTTP 404.

Các thao tác `POST`, `PATCH`, `DELETE` yêu cầu `Content-Type: application/json` và tuân theo kiểm tra Origin như API auth. `userId` luôn lấy từ session, không nhận từ body.

### Quy tắc dữ liệu

- `date`: ngày lịch địa phương đúng định dạng `YYYY-MM-DD`; phải là ngày thực sự tồn tại và không bị đổi sang UTC.
- `startTime`, `endTime`: định dạng `HH:mm`; cùng một ngày và `endTime` phải sau `startTime`.
- `name`: bắt buộc, sau khi trim dài 1–120 ký tự.
- `priority`: `low`, `normal` hoặc `high`; mặc định `normal`.
- `group`: chuỗi tùy chọn tối đa 80 ký tự.
- `description`: chuỗi tùy chọn tối đa 2.000 ký tự.
- `note`: chuỗi tùy chọn tối đa 5.000 ký tự, tách biệt với mô tả kế hoạch.
- `repeat`: công việc một lần là `none`; lần được sinh từ chuỗi là `daily`, `weekly` hoặc `monthly`.
- `completed`: mặc định `false`. `completedAt` là timestamp UTC khi hoàn thành và là `null` khi chưa hoàn thành.
- Trường tùy chọn `group`, `description`, `note` nhận chuỗi hoặc `null`; chuỗi rỗng sau khi trim được lưu thành `null`.
- Client không được gửi hoặc sửa `userId`, `seriesId`, `originalDate`, `completedAt`, `createdAt`, `updatedAt`. Ngày và trạng thái có endpoint riêng.

Task trả về có dạng:

```json
{
  "id": "<object-id>",
  "date": "2026-10-04",
  "name": "Lập kế hoạch ngày",
  "startTime": "09:00",
  "endTime": "10:00",
  "priority": "normal",
  "group": "Cá nhân",
  "description": "Mô tả kế hoạch",
  "note": null,
  "repeat": "none",
  "recurrence": null,
  "completed": false,
  "completedAt": null,
  "createdAt": "<timestamp-UTC>",
  "updatedAt": "<timestamp-UTC>"
}
```

Response không chứa `userId`.

Với lần được sinh từ chuỗi, `recurrence` có dạng:

```json
{
  "seriesId": "<object-id>",
  "originalDate": "2026-10-05",
  "frequency": "weekly"
}
```

`originalDate` là ngày dự kiến ban đầu và không đổi khi chuyển công việc sang ngày khác.

### `POST /api/tasks`

```json
{
  "date": "2026-10-04",
  "name": "Lập kế hoạch ngày",
  "startTime": "09:00",
  "endTime": "10:00",
  "priority": "normal",
  "group": "Cá nhân",
  "description": "Mô tả kế hoạch",
  "note": null,
  "repeat": "none"
}
```

- HTTP 201: `{ "task": { ... } }`.
- HTTP 400: body, ngày, giờ, enum hoặc giới hạn văn bản không hợp lệ; có trường không được hỗ trợ.

Endpoint này chỉ tạo công việc một lần và chỉ chấp nhận `repeat="none"`.

### `POST /api/tasks/series`

Tạo cấu hình chuỗi và tất cả lần thực hiện trong khoảng hữu hạn:

```json
{
  "date": "2026-10-05",
  "name": "Tập thể dục",
  "startTime": "06:30",
  "endTime": "07:00",
  "priority": "normal",
  "group": "Sức khỏe",
  "description": null,
  "repeat": {
    "frequency": "weekly",
    "weekdays": [1, 3, 5],
    "endDate": "2026-12-31"
  }
}
```

- `frequency`: `daily`, `weekly` hoặc `monthly`.
- `endDate` bắt buộc, được tính trong khoảng và phải cách `date` tối đa 365 ngày — tổng khoảng tối đa 366 ngày.
- `weekdays` chỉ dùng và bắt buộc với `weekly`; là mảng không trùng từ 1 (thứ Hai) đến 7 (Chủ nhật).
- `monthly` dùng đúng ngày trong tháng của `date`. Tháng không có ngày đó bị bỏ qua; ví dụ chuỗi ngày 31 bỏ tháng Hai nhưng vẫn có ngày 31 tháng Ba.
- Client không được gửi note, completed, completedAt, chủ sở hữu hoặc ID liên kết cho các lần sinh.
- Nếu quy tắc không tạo được lần nào trong khoảng, API trả HTTP 400.

HTTP 201 trả gọn, không trả toàn bộ công việc:

```json
{
  "series": {
    "id": "<object-id>",
    "startDate": "2026-10-05",
    "endDate": "2026-12-31",
    "frequency": "weekly",
    "weekdays": [1, 3, 5],
    "stoppedFromDate": null
  },
  "createdCount": 38
}
```

Backend tạo `TaskSeries` và các `Task` trong một MongoDB transaction; lỗi giữa chừng rollback toàn bộ. Unique index theo user/chuỗi/ngày dự kiến ngăn tạo trùng. Đọc lịch, reload hoặc khởi động backend không sinh thêm lần thực hiện.

### `GET /api/tasks/series/:seriesId`

Trả metadata tối thiểu của chuỗi để giao diện hiển thị đúng quy tắc, không suy đoán từ một lần thực hiện:

```json
{
  "series": {
    "id": "<object-id>",
    "startDate": "2026-10-05",
    "endDate": "2026-12-31",
    "frequency": "weekly",
    "weekdays": [1, 3, 5],
    "name": "Tập thể dục",
    "startTime": "06:30",
    "endTime": "07:00",
    "priority": "normal",
    "group": "Sức khỏe",
    "description": null,
    "stoppedFromDate": null,
    "createdAt": "<timestamp-UTC>",
    "updatedAt": "<timestamp-UTC>"
  }
}
```

Endpoint yêu cầu phiên hợp lệ và chỉ trả chuỗi thuộc user hiện tại. ID sai trả 400; không tồn tại hoặc thuộc user khác trả 404.

### `POST /api/tasks/series/:seriesId/stop`

```json
{ "fromDate": "2026-12-01" }
```

`fromDate` phải nằm trong khoảng gốc của chuỗi. Từ ngày này theo `originalDate`, backend xóa lần chưa hoàn thành và chưa có note; giữ lần đã hoàn thành hoặc có note. Lần đã chuyển ngày vẫn được xét theo ngày dự kiến ban đầu.

HTTP 200:

```json
{
  "series": { "id": "<object-id>", "stoppedFromDate": "2026-12-01" },
  "removedCount": 8,
  "keptCount": 2
}
```

Gọi lại không tái sinh lần đã xóa. Chuỗi không tồn tại hoặc thuộc tài khoản khác trả HTTP 404. Chặng này chưa hỗ trợ sửa hàng loạt quy tắc hoặc toàn bộ chuỗi.

### `GET /api/tasks`

Chọn đúng một kiểu truy vấn:

- Một ngày: `?date=2026-10-04&page=1&limit=50`
- Khoảng ngày: `?from=2026-10-01&to=2026-10-31&page=1&limit=50`

Khoảng ngày tối đa 366 ngày. `page` mặc định 1; `limit` mặc định 50 và tối đa 100. Danh sách sắp theo `startTime`, sau đó `_id` để ổn định.

```json
{
  "tasks": [],
  "pagination": { "page": 1, "limit": 50, "total": 0, "pages": 0 }
}
```

### `GET /api/tasks/:id`

HTTP 200: `{ "task": { ... } }`.

### `PATCH /api/tasks/:id`

Sửa một hoặc nhiều trường: `name`, `startTime`, `endTime`, `priority`, `group`, `description`, `note`. Body rỗng hoặc trường ngoài danh sách trả HTTP 400. Nếu sửa một đầu thời gian, cặp giờ sau cập nhật vẫn phải hợp lệ. Với công việc lặp, thao tác chỉ ảnh hưởng đúng lần đó.

HTTP 200: `{ "task": { ... } }`.

### `PATCH /api/tasks/:id/date`

```json
{ "date": "2026-10-05" }
```

Chuyển ngày nhưng giữ nguyên note, mô tả, trạng thái hoàn thành và liên kết chuỗi. `originalDate` không đổi. HTTP 200: `{ "task": { ... } }`.

### `PATCH /api/tasks/:id/completion`

```json
{ "completed": true }
```

Phải gửi boolean rõ ràng, không dùng toggle. Chuyển sang `true` đặt `completedAt`; chuyển sang `false` đặt `completedAt=null`. Gửi lại cùng giá trị không thay đổi `completedAt`. HTTP 200: `{ "task": { ... } }`.

### `DELETE /api/tasks/:id`

Gửi JSON `{}` cùng Origin hợp lệ. Thành công trả HTTP 204 và không có body. Với công việc lặp, chỉ lần đó bị xóa và không tự sinh lại.

### `GET /api/tasks/summary?date=2026-10-04`

```json
{
  "date": "2026-10-04",
  "total": 0,
  "completed": 0,
  "incomplete": 0,
  "completionPercentage": 0
}
```

Phần trăm là số nguyên làm tròn gần nhất. Ngày không có công việc trả toàn bộ số đếm và phần trăm bằng 0.

### `GET /api/tasks/summaries?from=2026-01-01&to=2026-12-31`

Trả tổng quan theo từng ngày có công việc trong khoảng, tối đa 366 ngày. Backend dùng MongoDB aggregation (phép gom nhóm và tính toán ngay trong database), tính trên toàn bộ dữ liệu phù hợp chứ không phụ thuộc phân trang của `GET /api/tasks`.

```json
{
  "from": "2026-01-01",
  "to": "2026-12-31",
  "summaries": [
    {
      "date": "2026-10-04",
      "total": 2,
      "completed": 1,
      "incomplete": 1,
      "completionPercentage": 50
    }
  ]
}
```

Ngày không có công việc không xuất hiện trong `summaries`; frontend coi ngày thiếu là các số đếm 0, không phải hoàn thành 100%. Response không chứa tên, mô tả, note hoặc dữ liệu nhạy cảm. Thiếu/sai ngày, `to < from`, khoảng quá 366 ngày hoặc query ngoài `from`, `to` trả HTTP 400. Dữ liệu luôn giới hạn theo user của session.

Danh sách và tổng quan tính trên các `Task` thực tế còn tồn tại, gồm công việc một lần và từng lần lặp; không đếm thêm document `TaskSeries`. Công việc đã chuyển ngày chỉ được tính ở ngày đích. Frontend chặng 3B.2 dùng các endpoint chuỗi để tạo, hiển thị metadata thật và dừng lặp; ảnh chưa triển khai.

## Nhật ký ngày

Mọi endpoint dưới `/api/journals` yêu cầu cookie phiên hợp lệ và chỉ truy cập dữ liệu của user trong session. Ngày dùng `YYYY-MM-DD`, không chuyển sang UTC. Nội dung là văn bản thuần tối đa 20.000 ký tự; backend giữ nguyên tiếng Việt, xuống dòng và khoảng trắng nhưng từ chối nội dung chỉ có khoảng trắng.

`version` là số tăng sau mỗi lần cập nhật, dùng để tránh một tab ghi đè dữ liệu mới của tab khác. Tạo mới phải gửi `version: null`; cập nhật và xóa phải gửi version mới nhất đã đọc. Xung đột trả HTTP 409, client phải đọc lại dữ liệu rồi để người dùng quyết định.

Frontend chặng 4B giữ nguyên bản nháp khi nhận HTTP 409. Thao tác **Đọc bản mới nhất** chỉ tải dữ liệu để đối chiếu và cập nhật version nền, không tự thay nội dung đang gõ. Người dùng có thể xác nhận bỏ bản nháp để dùng bản mới nhất, hoặc giữ/chỉnh/ghép bản nháp rồi chủ động lưu bằng version mới nhất. Nếu bản ghi đã bị tab khác xóa, cập nhật bằng version cũ nhận HTTP 404; frontend xử lý như xung đột và chỉ tạo lại khi người dùng chủ động lưu với `version: null`.

### `GET /api/journals/:date`

Ngày có nhật ký trả HTTP 200:

```json
{
  "journal": {
    "date": "2026-10-04",
    "content": "Một ngày đáng nhớ.\nDòng thứ hai.",
    "version": 2,
    "createdAt": "2026-10-04T02:00:00.000Z",
    "updatedAt": "2026-10-04T03:00:00.000Z"
  }
}
```

Ngày chưa có nhật ký trả HTTP 200 với `{ "journal": null }`; endpoint không tự tạo document. Response không chứa `userId`.

### `PUT /api/journals/:date`

Tạo mới:

```json
{
  "content": "Nội dung nhật ký",
  "version": null
}
```

- HTTP 201: tạo thành công và trả `{ "journal": { ... } }` với `version: 1`.
- HTTP 409: ngày này đã có nhật ký, kể cả khi hai request tạo đồng thời.

Cập nhật dùng version đã đọc:

```json
{
  "content": "Nội dung đã sửa",
  "version": 1
}
```

- HTTP 200: cập nhật thành công, trả journal với version tăng thêm 1.
- HTTP 404: user hiện tại không có nhật ký ở ngày đó.
- HTTP 409: journal còn tồn tại nhưng version không khớp; không có dữ liệu nào bị ghi đè.

Body ngoài `content`, `version`; content sai kiểu/rỗng/toàn khoảng trắng/quá dài; version thiếu hoặc sai kiểu đều trả HTTP 400. Client không được gửi `userId`, timestamps hoặc trường hệ thống. Thao tác yêu cầu JSON và Origin hợp lệ.

### `DELETE /api/journals/:date`

```json
{ "version": 2 }
```

- HTTP 204: xóa thành công, không có body.
- HTTP 404: không có nhật ký thuộc user hiện tại ở ngày đó.
- HTTP 409: version cũ; nhật ký mới không bị xóa.

Xóa yêu cầu JSON và Origin hợp lệ. Không dùng content rỗng để thay cho thao tác xóa.

### `GET /api/journals?from=2026-01-01&to=2026-12-31&page=1&limit=20`

Khoảng tối đa 366 ngày. `page` mặc định 1; `limit` mặc định 20, tối đa 100. Danh sách sắp theo ngày giảm dần và chỉ trả metadata cùng đoạn trích tối đa 160 ký tự, không tải toàn bộ content:

```json
{
  "journals": [
    {
      "date": "2026-10-04",
      "excerpt": "Một ngày đáng nhớ. Dòng thứ hai.",
      "version": 2,
      "createdAt": "2026-10-04T02:00:00.000Z",
      "updatedAt": "2026-10-04T03:00:00.000Z"
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 1,
    "pages": 1
  }
}
```

Thiếu/sai `from`, `to`; `to < from`; khoảng quá 366 ngày; page/limit sai hoặc query ngoài danh sách cho phép trả HTTP 400. Nhật ký độc lập với công việc: ngày không có task vẫn có thể tạo và xuất hiện trong danh sách.

## Ảnh riêng tư cho công việc và nhật ký — 4C.1

Mọi endpoint dưới đây yêu cầu cookie phiên hợp lệ và chỉ truy cập dữ liệu của user trong session. Bucket R2 là private; response không chứa `userId`, object key, access key hoặc URL public lâu dài. URL `fullUrl` và `thumbnailUrl` là endpoint nội bộ của API.

Giới hạn V1: tối đa 12 ảnh cho mỗi task hoặc journal, 24 khoảnh khắc mỗi ngày; input tối đa 8 MiB; caption tối đa 500 ký tự. Chỉ nhận JPEG, PNG và WebP tĩnh sau khi kiểm tra bytes và giải mã thật. Backend xoay orientation, bỏ metadata, tạo WebP full tối đa 2.560 px cùng thumbnail tối đa 480 px; không giữ file gốc.

Metadata ảnh trả về gồm `id`, `caption`, `mimeType`, `byteSize`, kích thước full/thumbnail, `version`, timestamps, `fullUrl` và `thumbnailUrl`.

### `POST /api/tasks/:taskId/images`

Gửi `multipart/form-data` với đúng một trường file tên `file`, `clientUploadId` là UUID và `caption` tùy chọn. Origin phải đúng `FRONTEND_ORIGIN`. Không gửi JSON cho endpoint này.

- HTTP 201 khi tạo ảnh mới.
- HTTP 200 khi gửi lại cùng `clientUploadId`, cùng bytes và caption; response trả đúng asset cũ.
- HTTP 409 khi dùng lại `clientUploadId` với payload khác hoặc đã đủ 12 ảnh.
- HTTP 400/413/415 lần lượt cho form/bytes sai, file quá lớn/pixel vượt trần, hoặc định dạng không hỗ trợ.

### `GET /api/tasks/:taskId/images`

Trả mảng `images` đã sắp theo thời điểm tạo. Task sai ID trả 400; không tồn tại hoặc thuộc user khác trả 404.

### `POST /api/journals/:date/images`

Multipart giống ảnh task và bắt buộc thêm trường `version`: dùng chuỗi `null` khi ngày chưa có journal, hoặc version nguyên dương mới nhất đã đọc. Ảnh đầu có thể tạo journal với content rỗng và version 1. Mỗi lần thêm ảnh thành công làm tăng version của journal hiện có. Xung đột version trả HTTP 409 và không ghi đè.

### `GET /api/journals/:date/images`

Trả `images` cùng `journalVersion`. Ngày chưa có journal trả mảng rỗng và `journalVersion: null`; thao tác đọc không tự tạo dữ liệu.

### `POST /api/moments/:date/images`

Khoảnh khắc là ảnh trong ngày, chỉ gắn với user và ngày `YYYY-MM-DD`. Multipart giống ảnh task, không gửi `version`. Không tạo hoặc thay đổi journal; ảnh xuất hiện trong Hành trình. Đủ 24 ảnh trong ngày trả HTTP 409. Response là `{ "image": … }`.

### `GET /api/moments?limit=14&before=2026-12-29`

Trả `{ "days": [{ "date", "images" }], "nextBefore" }`: ngày mới nhất trước, ảnh trong ngày theo thời điểm tạo. `limit` là số ngày, từ 1 đến 31, mặc định 14. `before` chỉ lấy các ngày trước ngày đó; `nextBefore` là giá trị cho lần gọi tiếp theo hoặc `null` khi đã hết. Sửa chú thích và xóa dùng `/api/images/:imageId` như ảnh task. Mỗi ngày có thêm `coverImageId` là ảnh đại diện.

### `GET /api/moments/:date/images`

Trả `{ "date", "images", "coverImageId" }` của một ngày; ngày chưa có ảnh trả mảng rỗng và `coverImageId: null`.

### `PUT /api/moments/:date/cover`

Gửi JSON `{ "imageId": "…" }` để chọn ảnh đại diện của ngày; trả cùng dạng với endpoint trên. Ảnh không thuộc ngày đó hoặc thuộc user khác trả 404. Khi chưa chọn, ảnh đầu tiên của ngày là đại diện; khi ảnh đã chọn bị xóa, backend tự dùng ảnh còn lại.

### `GET /api/moments/covers?month=2026-12`

Trả `{ "covers": [{ "date", "image", "imageCount" }] }` cho lịch tháng, chỉ gồm ngày có khoảnh khắc.

### `GET /api/images/:imageId/file?variant=full|thumbnail`

Backend kiểm tra session, owner và quan hệ task/journal trước rồi mới đọc R2. Thành công trả `image/webp`, `Cache-Control: private, no-store`, `Content-Disposition: inline` và `X-Content-Type-Options: nosniff`. Không đăng nhập trả 401; ảnh của user khác hoặc đã bị xóa trả 404.

### `PATCH /api/images/:imageId`

Yêu cầu JSON, Origin hợp lệ, `caption` và `version` ảnh. Với ảnh journal phải kèm `journalVersion`; với ảnh task và khoảnh khắc không được gửi trường này. Thành công trả metadata ảnh có version tăng 1 và, khi áp dụng, `journalVersion` mới. Version cũ trả 409.

### `DELETE /api/images/:imageId`

Yêu cầu JSON và Origin hợp lệ, body có `version`; ảnh journal phải kèm `journalVersion`. Ảnh bị ẩn khỏi API trong transaction trước khi gọi R2. HTTP 200 cùng `cleanupStatus: deleted` khi hai object đã dọn; HTTP 202 cùng `cleanupStatus: pending` khi job bền vững sẽ retry. Xóa ảnh cuối của journal chỉ-ảnh đồng thời xóa journal rỗng và trả `journalVersion: null`.

Xóa task hoặc journal có ảnh có thể trả HTTP 200/202 cùng trạng thái cleanup thay cho 204. Chuyển ngày task giữ nguyên ảnh vì ID task không đổi. Dừng chuỗi lặp giữ lần có ảnh đang hoạt động, giống lần có note hoặc đã hoàn thành.

### Lỗi dịch vụ ảnh

Thiếu cấu hình hoặc R2 gián đoạn trả HTTP 503, mã `MEDIA_STORAGE_UNAVAILABLE` và `Retry-After: 5`. Việc này không phải phiên hết hạn và không ảnh hưởng endpoint auth/task/journal không dùng storage. Quá nhiều upload đang xử lý trả HTTP 429. MongoDB gián đoạn vẫn dùng lỗi `DATABASE_UNAVAILABLE` bên dưới.

## Hành trình

Mọi endpoint `/api/journey/*` yêu cầu phiên hợp lệ, chỉ đọc/ghi dữ liệu của user hiện tại và giữ hành vi HTTP 401/503 chung. Các thao tác ghi yêu cầu JSON cùng Origin hợp lệ. Hành trình trả nhật ký, ảnh/chú thích nhật ký và ảnh Khoảnh khắc; không trả task, note task hoặc ảnh task.

### Album năm và tháng

- `GET /api/journey/year/:year`: trả đúng 12 phần tử `months` theo thứ tự lịch. Mỗi tháng chỉ có metadata gọn gồm `title`, `customTitle`, số ngày/ảnh, đoạn trích ngắn và tối đa một ảnh bìa thumbnail; không tải nội dung đầy đủ hoặc ảnh full của cả năm.
- `GET /api/journey/month/:year/:month`: trả `album` và tối đa 6 `previewDays`. Ngày nổi bật được ưu tiên; phần còn lại được phân bố ổn định theo thời gian rồi toàn bộ được sắp tăng dần.
- `PUT /api/journey/albums/:year/:month`: cập nhật `{ "title": "Mùa thu", "coverImageId": null }`. `title` tùy chọn, tối đa 100 ký tự; `coverImageId=null` dùng bìa tự động. Ảnh thủ công phải là ảnh journal hoặc moment ready, thuộc user hiện tại và nằm đúng tháng. Response giống endpoint tháng.

Album tự động ưu tiên ảnh của nhật ký nổi bật, sau đó ảnh đầu tiên theo ngày; trong một ngày, ảnh nhật ký đứng trước ảnh Khoảnh khắc. Nếu không có ảnh, client dùng đoạn trích nhật ký; không tạo ảnh giả. Metadata album có unique index `userId + year + month`. Xóa ảnh/journal nguồn không làm treo bìa hoặc đoạn trích: tham chiếu thủ công được dọn và response quay về fallback hợp lệ.

### Ngày trong Album

- `GET /api/journey/days?from=2026-10-01&to=2026-10-31&page=1&limit=20`: trả các ngày có journal hoặc ảnh, sắp ngày tăng dần và phân trang. Khoảng tối đa 366 ngày; `limit` mặc định 20, tối đa 50.
- `GET /api/journey/days/:date`: trả đầy đủ nội dung journal, version, highlight và ảnh/chú thích của ngày; ngày trống trả `{ "date", "entry": null }`. Ngày chỉ có ảnh Khoảnh khắc trả `content` rỗng và `journalId`, `version`, `createdAt`, `updatedAt` là `null`.
- `GET /api/journey/covers?from=2026-10-01&to=2026-10-31&page=1&limit=20`: trả bộ chọn ảnh bìa phân trang, chỉ gồm ảnh journal và moment ready của user trong khoảng. Endpoint này cho phép khoảng dài để dùng cho giai đoạn.

Mỗi thẻ ngày gọn có `journalId` (`null` khi ngày chỉ có ảnh Khoảnh khắc), `date`, `excerpt`, `imageCount`, tối đa ba thumbnail `images` và `highlight`. Ảnh chỉ chứa metadata cùng URL API có session; không trả object key, `userId` hoặc bí mật R2. Ngày/query sai, `to < from`, khoảng danh sách ngày quá 366 ngày, `page`/`limit` sai hoặc field lạ trả HTTP 400.

### Khoảnh khắc nổi bật

`POST /api/journey/highlights`:

```json
{ "sourceType": "journal", "sourceId": "507f1f77bcf86cd799439011" }
```

HTTP 201 khi tạo, HTTP 200 khi gửi lại cùng journal (idempotent). `sourceType` khác `journal` trả 400; nguồn không tồn tại hoặc thuộc tài khoản khác trả 404. Response trả `{ "highlight": { "id", "sourceType", "sourceId", "createdAt" } }`. Highlight task cũ không được trả trong Album mới và không bị xóa hàng loạt.

`DELETE /api/journey/highlights/:highlightId` trả 204. ID không hợp lệ trả 400; highlight không tồn tại/khác chủ trả 404. Xóa journal gốc cũng dọn highlight trong transaction.

### Giai đoạn cá nhân

- `GET /api/journey/phases`: trả tối đa 100 giai đoạn, mới nhất theo ngày bắt đầu trước.
- `GET /api/journey/phases/:phaseId/days?page=1&limit=20`: trả các ngày có journal hoặc ảnh thuộc giai đoạn theo trang. Endpoint không áp giới hạn 366 ngày cho toàn giai đoạn và không tải toàn bộ một lần.
- `POST /api/journey/phases`: tạo và trả HTTP 201.
- `PATCH /api/journey/phases/:phaseId`: sửa các trường được phép và trả HTTP 200.
- `DELETE /api/journey/phases/:phaseId`: xóa giai đoạn, trả HTTP 204; journal/ảnh gốc không bị xóa.

Body tạo gồm `name` (1–120 ký tự), `startDate`, `endDate`, `coverImageId` (`null` hoặc ID ảnh journal/moment private đã có), `introduction` (tối đa 2.000 ký tự) và `summary` (tối đa 5.000 ký tự). `endDate` không trước `startDate`. Backend xác nhận bìa là ảnh journal hoặc moment ready, thuộc user hiện tại và nằm trong khoảng giai đoạn; ảnh task, ngoài khoảng hoặc khác chủ trả 400. Xóa trực tiếp ảnh bìa hoặc journal chứa ảnh đó đặt `coverImageId` về `null` mà không xóa dữ liệu nguồn khác.

## Góc của mình — hồ sơ riêng tư

Mọi endpoint `/api/profile*` yêu cầu phiên hợp lệ và chỉ truy cập hồ sơ/ảnh của tài khoản hiện tại. Các thao tác ghi yêu cầu Origin hợp lệ; JSON dùng cho lưu/discard, còn upload dùng `multipart/form-data`. Response không trả `userId`, object key R2 hoặc URL public.

### `GET /api/profile`

Trả `{ "profile": { ... } }`. Hồ sơ gồm `displayName`, `tagline`, `about`, `aspiration`, `avatar`, `decorations`, `version`, `createdAt`, `updatedAt`. Tài khoản chưa từng lưu hồ sơ vẫn nhận dữ liệu rỗng hợp lệ với `version=0` và tên hiển thị hiện có.

Mỗi ảnh trả metadata an toàn: `id`, `role`, `caption`, kích thước, `mimeType="image/webp"`, `version`, timestamp và hai đường dẫn API private `fullUrl`/`thumbnailUrl`.

### `PUT /api/profile`

Body đầy đủ:

```json
{
  "displayName": "Tên hiển thị",
  "tagline": "Một câu giới thiệu ngắn",
  "about": "Lời giới thiệu",
  "aspiration": "Điều đang hướng tới",
  "avatarImageId": null,
  "decorationImageIds": [],
  "captions": {},
  "version": 0
}
```

Giới hạn lần lượt là 80, 160, 3.000 và 2.000 ký tự; tối đa bốn ảnh trang trí, caption tối đa 200 ký tự. Chỉ được gắn ảnh profile ready thuộc chính tài khoản và đúng role. Backend cập nhật tên trong `User` cùng hồ sơ bằng transaction rồi trả profile mới. Version cũ trả HTTP 409; client phải giữ bản nháp, đọc bản mới nhất và để người dùng quyết định trước khi lưu lại.

### `POST /api/profile/images`

Upload một trường `file`, `role=avatar|decoration`, `caption` tùy chọn và `clientUploadId` qua multipart. Chỉ nhận JPEG, PNG hoặc WebP tĩnh tối đa 8 MiB; backend kiểm tra bytes thật, xử lý orientation, bỏ EXIF và tạo WebP full/thumbnail. Cùng `clientUploadId` và payload trả lại ảnh cũ (HTTP 200), upload mới trả HTTP 201. Ảnh mới ở trạng thái tạm tối đa một giờ cho đến khi được gắn bằng `PUT /api/profile`.

### `POST /api/profile/images/discard`

Body `{ "imageIds": ["..."] }`, từ 1 đến 10 ID ảnh tạm thuộc tài khoản. HTTP 200 trả `cleanupStatus="deleted"`; HTTP 202 trả `cleanupStatus="pending"` khi worker cần retry R2. Không thể dùng endpoint này để xóa ảnh đang gắn vào hồ sơ.

### `GET /api/profile/images/:imageId/file?variant=full|thumbnail`

Backend kiểm tra session/chủ sở hữu rồi stream ảnh với `Cache-Control: private, no-store`. ID khác tài khoản hoặc không còn hợp lệ trả 404. Thiếu R2 hoặc R2 gián đoạn trả HTTP 503 với `MEDIA_STORAGE_UNAVAILABLE`; quá nhiều upload đồng thời trả 429.

## Database tạm thời không sẵn sàng

Endpoint cần MongoDB trả HTTP 503 khi kết nối database bị gián đoạn:

```json
{
  "code": "DATABASE_UNAVAILABLE",
  "error": "Dữ liệu tạm thời không sẵn sàng. Vui lòng thử lại sau."
}
```

Response có `Retry-After: 5`, không chứa URI hoặc chi tiết Atlas. Với `/api/auth/me`, HTTP 503 không có nghĩa phiên hết hạn: client phải giữ trạng thái chưa xác định và cho thử lại, không chuyển sang đăng nhập như khi nhận HTTP 401.

`GET /api/health` chỉ xác nhận Express đang chạy. `GET /api/ready` mới xác nhận MongoDB ping thành công.

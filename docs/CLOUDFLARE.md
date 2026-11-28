# راهنمای Cloudflare Pages

## معماری مورد انتظار

- پروژه Pages: naghshino
- Build command: خالی (سایت استاتیک است)
- Build output directory: ریشه مخزن، مطابق تنظیمات پروژه
- Functions directory: functions/ (به‌صورت خودکار توسط Pages شناسایی می‌شود)
- D1 binding: نام متغیر DB متصل به دیتابیس موجود naghshino-db
- Workers AI binding: نام متغیر AI
- Secret: ADMIN_TOKEN

## تنظیمات Production

در Cloudflare Dashboard، پروژه Pages با نام naghshino را باز کن.

1. در Settings → Functions → D1 database bindings، متغیر DB را به دیتابیس موجود naghshino-db متصل کن.
2. در Settings → Functions → Workers AI bindings، binding با نام دقیق AI را اضافه کن.
3. در Settings → Variables and Secrets، مقدار ADMIN_TOKEN را به‌صورت Secret تنظیم کن.
4. پس از هر تغییر binding یا secret، یک deployment جدید لازم است.
5. از تب Deployments مطمئن شو آخرین commit روی Production منتشر شده است.

مهم: مقدار Secret قابل خواندن مجدد از داشبورد نیست. اگر توکن گم شده، یک توکن تازه تولید و به‌عنوان Secret جایگزین کن؛ مقدار آن را در چت، HTML، Git یا localStorage قرار نده. رابط سایت توکن را فقط در حافظه همان نشست نگه می‌دارد.

## Migration دیتابیس

فایل migrations/0001_initial.sql طرح اولیه جدول‌های tasks و audit را ایجاد می‌کند. این migration از CREATE TABLE IF NOT EXISTS استفاده می‌کند. اگر دیتابیس Production قبلاً ساخته شده، آن را حذف نکن و برای بازسازی رابط کاربری دیتابیس را reset نکن.

## API و آزمون سلامت

- GET /api/health: سلامت API و وجود bindingها را بدون نیاز به ورود گزارش می‌کند.
- GET /api/agents: واحدهای سازمانی؛ نیازمند Bearer token.
- GET /api/tasks: فهرست وظایف؛ نیازمند Bearer token.
- POST /api/tasks: ثبت وظیفه؛ نیازمند Bearer token.
- PATCH /api/tasks/:id: تغییر وضعیت وظیفه؛ نیازمند Bearer token.
- POST /api/ceo/plan: ساخت برنامه با Workers AI و ذخیره وظایف؛ نیازمند Bearer token.
- GET /api/audit: گزارش رویدادها؛ نیازمند Bearer token.

## مدل و هزینه

API از binding داخلی Cloudflare Workers AI استفاده می‌کند و مدل پیش‌فرض @cf/meta/llama-3.1-8b-instruct است. سهمیه و هزینه تابع پلن و محدودیت‌های فعلی Cloudflare است.

## مرزهای امنیتی

- هیچ Secret در کد سمت مرورگر یا مخزن Git قرار نگیرد.
- CORS به همان origin سایت محدود بماند.
- عملیات مالی، انتشار عمومی، حذف اطلاعات و پیام به مشتری نیازمند تأیید صریح مالک است.
- API برنامه و وظیفه ثبت می‌کند؛ اجرای خودکار بیرونی در این نسخه پیاده‌سازی نشده است.

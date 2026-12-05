# إعداد لوحة التحكم

1. تم ربط إعدادات تطبيق Firebase بالمشروع `moohmeed-gamil` في `firebase-config.js`. إعدادات الويب ومعرّف API تُستخدم في واجهة المتصفح وليست كلمة مرور إدارية؛ لا تضع مفاتيح حساب الخدمة في ملفات الموقع.
2. ثبّت الحزم باستخدام `npm install` وشغّل الموقع بـ `npm run dev`، أو أنشئ نسخة الإنتاج بـ `npm run build`.
3. فعّل **Authentication > Email/Password**، ثم أنشئ حساب المدير من Firebase Console.
4. فعّل **Cloud Firestore** و**Storage** في المشروع.
5. انشر محتوى `firestore.rules` إلى قواعد Firestore، ومحتوى `storage.rules` إلى قواعد Storage.
6. امنح حساب المدير مطالبة **custom claim** باسم `admin: true` باستخدام Firebase Admin SDK من بيئة موثوقة على الخادم. لا تضع Admin SDK أو مفاتيح الخدمة في ملفات الموقع. بعد إضافة المطالبة، سجّل الخروج ثم الدخول مجدداً.

تُحفظ المنتجات في مجموعة `products` بالحقول `name`, `category`, `categoryId`, `description`, `price`, `active`, `imageUrl`, `imagePath`، وتُرفع الصور إلى Firebase Storage داخل `product-images/`. المنتجات الفعالة تظهر تلقائياً في الصفحة الرئيسية بنفس تصميمها الحالي. بيانات تسجيل الدخول لا تُنشأ من لوحة الموقع؛ أنشئ المستخدمين من Firebase Authentication.

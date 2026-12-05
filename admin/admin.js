import { initializeApp } from "firebase/app";
import {
    getAuth,
    onAuthStateChanged,
    signInWithEmailAndPassword,
    signOut
} from "firebase/auth";
import {
    collection,
    deleteDoc,
    doc,
    getFirestore,
    onSnapshot,
    serverTimestamp,
    setDoc,
    updateDoc
} from "firebase/firestore";
import { firebaseConfig, isFirebaseConfigured } from "../firebase-config.js";

const setupNotice = document.getElementById("setupNotice");
const loginPanel = document.getElementById("loginPanel");
const dashboard = document.getElementById("dashboard");
const signOutButton = document.getElementById("signOutButton");
const productDialog = document.getElementById("productDialog");
const productForm = document.getElementById("productForm");
const productGrid = document.getElementById("productGrid");
const imageInput = document.getElementById("productImage");
const imageUrlInput = document.getElementById("productImageUrl");
const imagePreview = document.getElementById("imagePreview");
let database;
let products = [];
let currentImageUrl = "";
let toastTimer;
let unsubscribeProducts = null;

if (!isFirebaseConfigured) {
    setupNotice.classList.remove("hidden");
    loginPanel.classList.add("hidden");
} else {
    const app = initializeApp(firebaseConfig);
    const auth = getAuth(app);
    database = getFirestore(app);

    const loginError = document.getElementById("loginError");
    const loginPasswordInput = document.getElementById("loginPassword");
    const togglePasswordButton = document.getElementById("togglePasswordButton");

    if (togglePasswordButton && loginPasswordInput) {
        togglePasswordButton.addEventListener("click", () => {
            const isHidden = loginPasswordInput.type === "password";
            loginPasswordInput.type = isHidden ? "text" : "password";
            togglePasswordButton.textContent = isHidden ? "إخفاء" : "إظهار";
        });
    }

    document.getElementById("loginForm").addEventListener("submit", async (event) => {
        event.preventDefault();
        const button = event.currentTarget.querySelector('button[type="submit"]');
        button.disabled = true;
        if (loginError) {
            loginError.textContent = "";
            loginError.classList.add("hidden");
        }
        try {
            await signInWithEmailAndPassword(
                auth,
                document.getElementById("loginEmail").value.trim(),
                loginPasswordInput.value
            );
        } catch (error) {
            const message = authErrorMessage(error);
            if (loginError) {
                loginError.textContent = message;
                loginError.classList.remove("hidden");
            }
            showToast(message, true);
        } finally {
            button.disabled = false;
        }
    });

    onAuthStateChanged(auth, async (user) => {
        if (!user) {
            if (unsubscribeProducts) {
                unsubscribeProducts();
                unsubscribeProducts = null;
            }
            loginPanel.classList.remove("hidden");
            dashboard.classList.add("hidden");
            signOutButton.classList.add("hidden");
            return;
        }

        try {
            const token = await user.getIdTokenResult();
            if (token.claims.admin !== true) {
                await signOut(auth);
                const message = "هذا الحساب ليس لديه صلاحية مدير. راجع إعدادات Firebase.";
                if (loginError) {
                    loginError.textContent = message;
                    loginError.classList.remove("hidden");
                }
                showToast(message, true);
                return;
            }
            loginPanel.classList.add("hidden");
            dashboard.classList.remove("hidden");
            signOutButton.classList.remove("hidden");
            if (unsubscribeProducts) unsubscribeProducts();
            unsubscribeProducts = onSnapshot(collection(database, "products"), (snapshot) => {
                products = snapshot.docs.map((product) => ({ id: product.id, ...product.data() }));
                renderProductCards();
            }, (error) => {
                console.error("تعذر تحميل المنتجات:", error);
                showToast("تعذر تحميل المنتجات. تحقق من صلاحيات Firestore.", true);
            });
        } catch (error) {
            console.error("تعذر التحقق من صلاحيات المدير:", error);
            showToast("تعذر التحقق من صلاحيات الحساب.", true);
        }
    });

    signOutButton.addEventListener("click", async () => {
        try {
            await signOut(auth);
        } catch (error) {
            showToast("تعذر تسجيل الخروج: " + error.message, true);
        }
    });

    document.getElementById("addProductButton").addEventListener("click", () => openProductDialog());
    document.getElementById("closeDialogButton").addEventListener("click", closeProductDialog);
    document.getElementById("cancelDialogButton").addEventListener("click", closeProductDialog);
    imageInput.addEventListener("change", previewSelectedImage);
    imageUrlInput.addEventListener("input", previewImageUrl);
    productForm.addEventListener("submit", saveProduct);
}

function renderProductCards() {
    document.getElementById("productCount").textContent = String(products.length);
    document.getElementById("activeCount").textContent = String(products.filter((product) => product.active).length);
    productGrid.replaceChildren();

    if (!products.length) {
        const empty = document.createElement("div");
        empty.className = "empty-state";
        empty.textContent = "لا توجد منتجات بعد. ابدأ بإضافة أول منتج.";
        productGrid.append(empty);
        return;
    }

    products.forEach((product) => {
        const card = document.createElement("article");
        card.className = "product-card";
        const image = document.createElement("img");
        image.className = "product-thumb";
        image.src = product.imageUrl || "";
        image.alt = product.name || "";
        const info = document.createElement("div");
        info.className = "product-info";
        const name = document.createElement("h3");
        name.textContent = product.name || "منتج بلا اسم";
        const description = document.createElement("p");
        description.textContent = product.description || "لا يوجد وصف";
        const meta = document.createElement("div");
        meta.className = "product-meta";
        const price = document.createElement("span");
        price.textContent = `QAR ${Number(product.price || 0).toFixed(2)}`;
        const status = document.createElement("span");
        status.className = `status-badge${product.active ? "" : " inactive"}`;
        status.textContent = product.active ? "معروض" : "مخفي";
        meta.append(price, status);
        const actions = document.createElement("div");
        actions.className = "card-actions";
        const editButton = document.createElement("button");
        editButton.className = "small-button edit-button";
        editButton.type = "button";
        editButton.textContent = "تعديل";
        editButton.addEventListener("click", () => openProductDialog(product));
        const deleteButton = document.createElement("button");
        deleteButton.className = "small-button delete-button";
        deleteButton.type = "button";
        deleteButton.textContent = "حذف";
        deleteButton.addEventListener("click", () => removeProduct(product));
        actions.append(editButton, deleteButton);
        info.append(name, description, meta, actions);
        card.append(image, info);
        productGrid.append(card);
    });
}

function openProductDialog(product) {
    productForm.reset();
    document.getElementById("productId").value = product?.id || "";
    document.getElementById("productName").value = product?.name || "";
    document.getElementById("productCategory").value = product?.category || "";
    document.getElementById("productDescription").value = product?.description || "";
    document.getElementById("productPrice").value = product?.price ?? "";
    document.getElementById("productActive").checked = product?.active ?? true;
    document.getElementById("dialogTitle").textContent = product ? "تعديل المنتج" : "إضافة منتج";
    currentImageUrl = product?.imageUrl || "";
    imageUrlInput.value = currentImageUrl.startsWith("data:") ? "" : currentImageUrl;
    imagePreview.src = currentImageUrl;
    imagePreview.classList.toggle("hidden", !currentImageUrl);
    productDialog.showModal();
}

function closeProductDialog() {
    productDialog.close();
    productForm.reset();
    imagePreview.removeAttribute("src");
    imagePreview.classList.add("hidden");
    currentImageUrl = "";
}

function previewSelectedImage() {
    const file = imageInput.files[0];
    if (!file) return;
    if (!file.type.startsWith("image/") || file.size > 5 * 1024 * 1024) {
        imageInput.value = "";
        showToast("اختر ملف صورة لا يتجاوز حجمه 5 ميجابايت.", true);
        return;
    }
    imageUrlInput.value = "";
    imagePreview.src = URL.createObjectURL(file);
    imagePreview.classList.remove("hidden");
}

function previewImageUrl() {
    const url = imageUrlInput.value.trim();
    if (url) {
        imageInput.value = "";
        imagePreview.src = url;
        imagePreview.classList.remove("hidden");
    } else if (!imageInput.files[0] && !currentImageUrl) {
        imagePreview.removeAttribute("src");
        imagePreview.classList.add("hidden");
    }
}

function compressImageToDataUrl(file, maxWidth = 720, quality = 0.78) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error("تعذر قراءة ملف الصورة."));
        reader.onload = () => {
            const img = new Image();
            img.onerror = () => reject(new Error("ملف الصورة غير صالح."));
            img.onload = () => {
                const scale = Math.min(1, maxWidth / img.width);
                const canvas = document.createElement("canvas");
                canvas.width = Math.round(img.width * scale);
                canvas.height = Math.round(img.height * scale);
                const ctx = canvas.getContext("2d");
                ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                const dataUrl = canvas.toDataURL("image/jpeg", quality);
                if (dataUrl.length > 750000) {
                    reject(new Error("حجم الصورة بعد الضغط ما زال كبيراً. اختر صورة أصغر أو استخدم رابطاً."));
                    return;
                }
                resolve(dataUrl);
            };
            img.src = reader.result;
        };
        reader.readAsDataURL(file);
    });
}

async function saveProduct(event) {
    event.preventDefault();
    const submitButton = productForm.querySelector('button[type="submit"]');
    submitButton.disabled = true;
    try {
        const id = document.getElementById("productId").value;
        const productRef = id ? doc(database, "products", id) : doc(collection(database, "products"));
        let imageUrl = imageUrlInput.value.trim() || currentImageUrl;
        const imageFile = imageInput.files[0];

        if (imageFile) {
            imageUrl = await compressImageToDataUrl(imageFile);
        } else if (!imageUrl) {
            throw new Error("يجب اختيار صورة للمنتج أو إدخال رابط صورة.");
        }

        const category = document.getElementById("productCategory").value.trim();
        const data = {
            name: document.getElementById("productName").value.trim(),
            category,
            categoryId: category.toLocaleLowerCase(),
            description: document.getElementById("productDescription").value.trim(),
            price: Number(document.getElementById("productPrice").value),
            active: document.getElementById("productActive").checked,
            imageUrl,
            updatedAt: serverTimestamp()
        };

        if (id) {
            await updateDoc(productRef, data);
        } else {
            await setDoc(productRef, { ...data, createdAt: serverTimestamp() });
        }
        closeProductDialog();
        showToast("تم حفظ المنتج بنجاح.");
    } catch (error) {
        console.error("تعذر حفظ المنتج:", error);
        showToast(`تعذر حفظ المنتج: ${error.message}`, true);
    } finally {
        submitButton.disabled = false;
    }
}

async function removeProduct(product) {
    if (!window.confirm(`هل تريد حذف "${product.name}"؟`)) return;
    try {
        await deleteDoc(doc(database, "products", product.id));
        showToast("تم حذف المنتج.");
    } catch (error) {
        console.error("تعذر حذف المنتج:", error);
        showToast(`تعذر حذف المنتج: ${error.message}`, true);
    }
}

function showToast(message, isError = false) {
    const toast = document.getElementById("toast");
    toast.textContent = message;
    toast.classList.toggle("error", isError);
    toast.classList.remove("hidden");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toast.classList.add("hidden"), 4500);
}

function authErrorMessage(error) {
    const messages = {
        "auth/invalid-credential": "البريد الإلكتروني أو كلمة المرور غير صحيحة.",
        "auth/invalid-email": "صيغة البريد الإلكتروني غير صحيحة.",
        "auth/too-many-requests": "محاولات كثيرة. حاول مرة أخرى لاحقاً."
    };
    return messages[error.code] || `تعذر تسجيل الدخول: ${error.message}`;
}

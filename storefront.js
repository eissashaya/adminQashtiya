import { initializeApp } from "firebase/app";
import { getAnalytics, isSupported } from "firebase/analytics";
import { getFirestore, collection, getDocs, query, where } from "firebase/firestore";
import { firebaseConfig, isFirebaseConfigured } from "./firebase-config.js";

if (isFirebaseConfigured) {
    try {
        const app = initializeApp(firebaseConfig);
        if (firebaseConfig.measurementId) {
            isSupported().then((supported) => {
                if (supported) getAnalytics(app);
            }).catch((error) => console.error("تعذر تهيئة Firebase Analytics:", error));
        }
        const database = getFirestore(app);
        const productsQuery = query(collection(database, "products"), where("active", "==", true));
        const snapshot = await getDocs(productsQuery);
        renderProducts(snapshot.docs.map((product) => ({ id: product.id, ...product.data() })));
    } catch (error) {
        console.error("تعذر تحميل المنتجات من Firebase:", error);
    }
}

function renderProducts(products) {
    const categories = new Map();
    products.forEach((product) => {
        const key = product.categoryId || product.category;
        if (!key) return;
        if (!categories.has(key)) categories.set(key, { name: product.category, products: [] });
        categories.get(key).products.push(product);
    });

    const categoriesContainer = document.querySelector(".categories-scroll");
    const productsContainer = document.querySelector(".products-container");
    categoriesContainer.replaceChildren();
    productsContainer.replaceChildren();

    let index = 0;
    for (const [key, category] of categories) {
        const groupId = `firebase-group-${index}`;
        const image = category.products.find((product) => product.imageUrl)?.imageUrl || "";
        const categoryLink = document.createElement("a");
        categoryLink.href = `#${groupId}`;
        categoryLink.className = `category-item${index === 0 ? " active" : ""}`;
        const circle = document.createElement("div");
        circle.className = "circle";
        const categoryImage = document.createElement("img");
        categoryImage.src = image;
        categoryImage.alt = category.name || "";
        circle.append(categoryImage);
        const categoryName = document.createElement("span");
        categoryName.textContent = category.name || "منتجات";
        categoryLink.append(circle, categoryName);
        categoriesContainer.append(categoryLink);

        const group = document.createElement("section");
        group.id = groupId;
        group.className = "product-group";
        const heading = document.createElement("h3");
        heading.className = "product-group-title";
        heading.textContent = category.name || "منتجات";
        const list = document.createElement("div");
        list.className = "product-list";

        category.products.forEach((product) => {
            const item = document.createElement("div");
            item.className = "product-item";
            item.tabIndex = 0;
            const imageWrapper = document.createElement("div");
            imageWrapper.className = "product-image-wrapper";
            const productImage = document.createElement("img");
            productImage.src = product.imageUrl || "";
            productImage.alt = product.name || "";
            imageWrapper.append(productImage);
            const details = document.createElement("div");
            details.className = "product-details";
            const name = document.createElement("div");
            name.className = "product-name";
            name.textContent = product.name || "";
            const description = document.createElement("div");
            description.className = "product-desc";
            description.textContent = product.description || "";
            const price = document.createElement("div");
            price.className = "product-price";
            price.textContent = `QAR ${Number(product.price || 0).toFixed(2)}`;
            details.append(name, description, price);
            item.append(imageWrapper, details);

            const openDetails = () => window.openModal(
                product.name || "",
                product.description || "",
                price.textContent,
                product.imageUrl || ""
            );
            item.addEventListener("click", openDetails);
            item.addEventListener("keydown", (event) => {
                if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    openDetails();
                }
            });
            list.append(item);
        });

        group.append(heading, list);
        productsContainer.append(group);
        index += 1;
    }

    if (!products.length) {
        const emptyMessage = document.createElement("p");
        emptyMessage.className = "product-group-title";
        emptyMessage.textContent = "لا توجد منتجات متاحة حالياً.";
        productsContainer.append(emptyMessage);
    }
}

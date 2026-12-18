(() => {
  const categories = [
    { id: "10000000-0000-4000-8000-000000000001", name: "Milky donuts", description: "Sweet treats", slug: "milky-donuts", active: true, sort_order: 1 },
    { id: "10000000-0000-4000-8000-000000000002", name: "Cupcakes", description: "Sweet treats", slug: "cupcakes", active: true, sort_order: 2 },
    { id: "10000000-0000-4000-8000-000000000003", name: "Small chops", description: "Savory bites", slug: "small-chops", active: true, sort_order: 3 },
    { id: "10000000-0000-4000-8000-000000000004", name: "Chin chin", description: "Crunchy snacks", slug: "chin-chin", active: true, sort_order: 4 },
    { id: "10000000-0000-4000-8000-000000000005", name: "Coated peanuts", description: "Crunchy snacks", slug: "coated-peanuts", active: true, sort_order: 5 },
    { id: "10000000-0000-4000-8000-000000000006", name: "Custom cakes", description: "Celebration cakes", slug: "custom-cakes", active: true, sort_order: 6 }
  ];
  const products = [
    { id: "20000000-0000-4000-8000-000000000001", name: "Milky donuts", description: "A little milky sweetness in every bite.", price: 6000, image: "assets/milky-donuts.jpg", badge: "MILKY & SWEET", category_id: categories[0].id, category: categories[0].name, active: true, featured: true, sort_order: 1 },
    { id: "20000000-0000-4000-8000-000000000002", name: "Cupcakes", description: "Little cakes, big celebration energy.", price: 8000, image: "assets/cupcakes.jpg", badge: "SWEET TREATS", category_id: categories[1].id, category: categories[1].name, active: true, featured: true, sort_order: 2 },
    { id: "20000000-0000-4000-8000-000000000003", name: "Small chops", description: "Savory bites for gatherings and cravings.", price: 18000, image: "assets/small-chops.jpg", badge: "SAVORY BITES", category_id: categories[2].id, category: categories[2].name, active: true, featured: true, sort_order: 3 },
    { id: "20000000-0000-4000-8000-000000000004", name: "Chin chin", description: "A little crunch to brighten your day.", price: 4500, image: "assets/chin-chin.jpg", badge: "CRUNCH TIME", category_id: categories[3].id, category: categories[3].name, active: true, featured: true, sort_order: 4 },
    { id: "20000000-0000-4000-8000-000000000005", name: "Coated peanuts", description: "Coated, crunchy and ready to snack.", price: 5000, image: "assets/coated-peanuts.jpg", badge: "SNACK FAVORITES", category_id: categories[4].id, category: categories[4].name, active: true, featured: true, sort_order: 5 },
    { id: "20000000-0000-4000-8000-000000000006", name: "Custom cakes", description: "Weddings, birthdays, anniversaries and more.", price: 45000, image: "assets/custom-cake.jpg", badge: "YOUR OCCASION", category_id: categories[5].id, category: categories[5].name, active: true, featured: true, sort_order: 6 }
  ];
  const defaultGallery = [
    { id: "30000000-0000-4000-8000-000000000001", caption: "Custom cakes", alt_text: "Custom celebration cake", image_url: "assets/custom-cake.jpg", active: true, sort_order: 1 },
    { id: "30000000-0000-4000-8000-000000000002", caption: "Milky donuts", alt_text: "Fresh milky donuts", image_url: "assets/milky-donuts.jpg", active: true, sort_order: 2 },
    { id: "30000000-0000-4000-8000-000000000003", caption: "Small chops", alt_text: "Party platter of small chops", image_url: "assets/small-chops.jpg", active: true, sort_order: 3 },
    { id: "30000000-0000-4000-8000-000000000004", caption: "Cupcakes", alt_text: "Vanilla cupcakes with pink and cream frosting", image_url: "assets/cupcakes.jpg", active: true, sort_order: 4 },
    { id: "30000000-0000-4000-8000-000000000005", caption: "Chin chin", alt_text: "Crunchy golden chin chin", image_url: "assets/chin-chin.jpg", active: true, sort_order: 5 },
    { id: "30000000-0000-4000-8000-000000000006", caption: "Coated peanuts", alt_text: "A bowl of coated peanuts", image_url: "assets/coated-peanuts.jpg", active: true, sort_order: 6 }
  ];
  const defaultSettings = {
    id: 1,
    business_name: "nathking cakes and snacks",
    description: "Custom cakes, sweet treats and small chops.",
    email: "",
    phone: "+2348023692908",
    logo_url: "assets/logo.png",
    primary_color: "#087b87",
    secondary_color: "#37251f",
    tertiary_color: "#faf6ef"
  };
  const config = window.NATHKING_SUPABASE_CONFIG || {};
  const configStarted = Boolean(config.url || config.anonKey);
  let client = null;
  let configurationError = "";
  if (configStarted) {
    if (!config.url || !config.anonKey) {
      configurationError = "Add both your Supabase project URL and publishable anon key in supabase-config.js.";
    } else if (!window.supabase || typeof window.supabase.createClient !== "function") {
      configurationError = "The Supabase client could not load. Check your internet connection and reload.";
    } else {
      try {
        client = window.supabase.createClient(config.url, config.anonKey, {
          auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
        });
      } catch (error) {
        configurationError = "The Supabase configuration is invalid.";
        console.error(configurationError, error);
      }
    }
  }

  function unwrapProducts(rows) {
    return rows.map(product => ({
      ...product,
      category: product.categories ? product.categories.name : categories.find(category => category.id === product.category_id)?.name || "Bakery"
    }));
  }

  async function uploadImage(file, folder) {
    if (!client) throw new Error("Supabase is not configured.");
    const extensions = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
    const extension = extensions[file.type];
    if (!extension) throw new Error("Choose a JPEG, PNG or WebP image.");
    const storagePath = `${folder}/${crypto.randomUUID()}.${extension}`;
    const bucket = client.storage.from("bakery-assets");
    const { error } = await bucket.upload(storagePath, file, { upsert: false, contentType: file.type });
    if (error) throw error;
    return { url: bucket.getPublicUrl(storagePath).data.publicUrl, storagePath };
  }

  async function loadPublicStore() {
    if (!client) return { products: [...products], categories: [...categories], settings: { ...defaultSettings }, reviews: [], gallery: [...defaultGallery] };
    const [categoryResult, productResult, settingsResult, reviewResult, galleryResult] = await Promise.all([
      client.from("categories").select("id,name,description,slug,active,sort_order").eq("active", true).order("sort_order"),
      client.from("products").select("id,name,description,price,image,badge,category_id,active,featured,sort_order,categories!inner(id,name,slug,description)").eq("active", true).eq("categories.active", true).order("sort_order"),
      client.from("store_settings").select("id,business_name,description,email,phone,logo_url,primary_color,secondary_color,tertiary_color").eq("id", 1).maybeSingle(),
      client.from("customer_reviews").select("id,customer_name,body,rating,created_at").eq("approved", true).order("created_at", { ascending: false }).limit(12),
      client.from("gallery_photos").select("id,caption,alt_text,image_url,active,sort_order,created_at").eq("active", true).order("created_at", { ascending: false }).order("sort_order")
    ]);
    for (const result of [categoryResult, productResult, settingsResult, reviewResult]) {
      if (result.error) throw result.error;
    }
    let gallery = galleryResult.data || [];
    if (galleryResult.error) {
      if (["42P01", "PGRST205"].includes(galleryResult.error.code)) {
        console.warn("The gallery table is not installed yet. Run the updated supabase-schema.sql to enable admin photo uploads.");
        gallery = [...defaultGallery];
      } else {
        throw galleryResult.error;
      }
    }
    return {
      categories: categoryResult.data || [],
      products: unwrapProducts(productResult.data || []),
      settings: {
        ...defaultSettings,
        ...(settingsResult.data || {}),
        phone: settingsResult.data?.phone || defaultSettings.phone
      },
      reviews: reviewResult.data || [],
      gallery
    };
  }

  async function requireAdmin() {
    if (!client) throw new Error("Supabase is not configured.");
    const { data: sessionData, error: sessionError } = await client.auth.getSession();
    if (sessionError) throw sessionError;
    const user = sessionData.session?.user;
    if (!user) return null;
    const { data, error } = await client.from("admin_users").select("user_id").eq("user_id", user.id).maybeSingle();
    if (error) throw error;
    if (!data) {
      await client.auth.signOut();
      throw new Error("This account is not an administrator. Ask the store owner to add your user ID to public.admin_users.");
    }
    return user;
  }

  window.NathkingStore = Object.freeze({
    client,
    categories: Object.freeze(categories),
    configurationError,
    isConfigured: () => Boolean(client),
    async loadPublicStore() {
      return loadPublicStore();
    },
    async signIn(email, password) {
      if (!client) throw new Error("Supabase is not configured.");
      const { data, error } = await client.auth.signInWithPassword({ email, password });
      if (error) throw error;
      try {
        const { data: adminRecord, error: adminError } = await client.from("admin_users").select("user_id").eq("user_id", data.user.id).maybeSingle();
        if (adminError) throw adminError;
        if (!adminRecord) {
          await client.auth.signOut();
          throw new Error("This account is not an administrator. Ask the store owner to add your user ID to public.admin_users.");
        }
      } catch (error) {
        if (error.message !== "This account is not an administrator. Ask the store owner to add your user ID to public.admin_users.") {
          await client.auth.signOut();
        }
        throw error;
      }
      return data.user;
    },
    async sendPasswordReset(email, redirectTo) {
      if (!client) throw new Error("Supabase is not configured.");
      const { error } = await client.auth.resetPasswordForEmail(email, { redirectTo });
      if (error) throw error;
    },
    async requireAdmin() {
      return requireAdmin();
    },
    async signOut(scope) {
      if (!client) return;
      const { error } = await client.auth.signOut(scope ? { scope } : undefined);
      if (error) throw error;
    },
    async changePassword(password) {
      if (!client) throw new Error("Supabase is not configured.");
      const { error } = await client.auth.updateUser({ password });
      if (error) throw error;
    },
    async getAdminData() {
      const results = await Promise.all([
        client.from("categories").select("id,name,description,slug,active,sort_order").order("sort_order"),
        client.from("products").select("id,name,description,price,image,badge,category_id,active,featured,sort_order,categories(id,name,slug)").order("sort_order"),
        client.from("orders").select("id,order_number,order_type,customer,items,total,status,approval_status,details,created_at").order("created_at", { ascending: false }).limit(500),
        client.from("store_settings").select("id,business_name,description,email,phone,logo_url,primary_color,secondary_color,tertiary_color").eq("id", 1).single(),
        client.rpc("get_admin_summary"),
        client.from("gallery_photos").select("id,caption,alt_text,image_url,active,sort_order,storage_path,created_at").order("created_at", { ascending: false }),
        client.from("customer_reviews").select("id,customer_name,body,rating,approved,created_at").order("created_at", { ascending: false })
      ]);
      if (results[5].error && ["42P01", "PGRST205"].includes(results[5].error.code)) {
        throw new Error("Run the updated supabase-schema.sql in Supabase to enable the Photos & reviews admin section.");
      }
      if (results[2].error && results[2].error.code === "42703") {
        throw new Error("Run the updated supabase-schema.sql in Supabase to enable cake enquiry approvals.");
      }
      for (const result of results) {
        if (result.error) throw result.error;
      }
      return {
        categories: results[0].data || [],
        products: unwrapProducts(results[1].data || []),
        orders: results[2].data || [],
        settings: {
          ...defaultSettings,
          ...results[3].data,
          phone: results[3].data.phone || defaultSettings.phone
        },
        summary: results[4].data,
        gallery: results[5].data || [],
        reviews: results[6].data || []
      };
    },
    async createGalleryPhoto(file, caption, altText) {
      const upload = await uploadImage(file, "gallery");
      const bucket = client.storage.from("bakery-assets");
      const { data, error } = await client.from("gallery_photos").insert({
        caption,
        alt_text: altText,
        image_url: upload.url,
        storage_path: upload.storagePath,
        active: true,
        sort_order: 0
      }).select("id").single();
      if (error) {
        const { error: cleanupError } = await bucket.remove([upload.storagePath]);
        if (cleanupError) console.error("Could not remove an unlinked gallery upload.", cleanupError);
        throw error;
      }
      return data;
    },
    async uploadProductImage(file) {
      return uploadImage(file, "products");
    },
    async removeUploadedAsset(storagePath) {
      const { error } = await client.storage.from("bakery-assets").remove([storagePath]);
      if (error) throw error;
    },
    async setGalleryPhotoActive(id, active) {
      const { error } = await client.from("gallery_photos").update({ active }).eq("id", id);
      if (error) throw error;
    },
    async deleteGalleryPhoto(photo) {
      const { error } = await client.from("gallery_photos").delete().eq("id", photo.id);
      if (error) throw error;
      if (!photo.storage_path) return null;
      const { error: storageError } = await client.storage.from("bakery-assets").remove([photo.storage_path]);
      return storageError ? storageError.message : null;
    },
    async createReview(review) {
      const { error } = await client.from("customer_reviews").insert(review);
      if (error) throw error;
    },
    async setReviewApproved(id, approved) {
      const { error } = await client.from("customer_reviews").update({ approved }).eq("id", id);
      if (error) throw error;
    },
    async deleteReview(id) {
      const { error } = await client.from("customer_reviews").delete().eq("id", id);
      if (error) throw error;
    },
    async saveProduct(product) {
      const { data, error } = await client.from("products").upsert(product).select("id").single();
      if (error) throw error;
      return data;
    },
    async deleteProduct(id) {
      const { error } = await client.from("products").delete().eq("id", id);
      if (error) throw error;
    },
    async saveCategory(category) {
      const { data, error } = await client.from("categories").upsert(category).select("id").single();
      if (error) throw error;
      return data;
    },
    async deleteCategory(id) {
      const { error } = await client.from("categories").delete().eq("id", id);
      if (error) throw error;
    },
    async updateOrderStatus(id, status) {
      const { error } = await client.from("orders").update({ status }).eq("id", id);
      if (error) throw error;
    },
    async updateCakeApproval(id, approvalStatus) {
      if (!["pending", "approved", "declined"].includes(approvalStatus)) {
        throw new Error("Choose pending, approved, or declined for a cake enquiry.");
      }
      const { error } = await client.from("orders").update({ approval_status: approvalStatus }).eq("id", id).eq("order_type", "custom_cake");
      if (error) throw error;
    },
    async saveSettings(settings) {
      const { error } = await client.from("store_settings").upsert({ id: 1, ...settings }, { onConflict: "id" });
      if (error) throw error;
    },
    async uploadLogo(file) {
      if (!client) throw new Error("Supabase is not configured.");
      const extension = file.name.split(".").pop().toLowerCase();
      const path = `brand/logo-${Date.now()}.${extension}`;
      const { error } = await client.storage.from("bakery-assets").upload(path, file, { upsert: false, contentType: file.type });
      if (error) throw error;
      return client.storage.from("bakery-assets").getPublicUrl(path).data.publicUrl;
    },
    async createOrder(customer, items) {
      if (!client) throw new Error("Online ordering is not available until Supabase is connected. Please contact the bakery directly.");
      const { data, error } = await client.rpc("create_order", {
        p_customer: customer,
        p_items: items.map(item => ({ product_id: item.id, quantity: item.quantity }))
      });
      if (error) throw error;
      return data;
    },
    async createCakeInquiry(customer, details) {
      if (!client) throw new Error("Cake enquiries are not available until Supabase is connected. Please contact the bakery directly.");
      const { data, error } = await client.rpc("create_cake_inquiry", { p_customer: customer, p_details: details });
      if (error) throw error;
      return data;
    },
    async createContactInquiry(customer, message) {
      if (!client) throw new Error("Contact messages are not available until Supabase is connected.");
      const { data, error } = await client.rpc("create_contact_inquiry", { p_customer: customer, p_message: message });
      if (error) throw error;
      return data;
    },
    async subscribe(email) {
      if (!client) throw new Error("Newsletter sign-up is not available until Supabase is connected.");
      const { error } = await client.from("newsletter_signups").insert({ email: email.toLowerCase() });
      if (error && error.code !== "23505") throw error;
    }
  });
})();

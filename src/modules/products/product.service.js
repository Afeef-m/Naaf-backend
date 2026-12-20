import "../categories/category.model.js";
import Product from "./product.model.js";
import mongoose from "mongoose";

export const getAllProducts = async (query) => {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, parseInt(query.limit, 10) || 10));

  const skip = (page - 1) * limit;
  const filter = {};

  // Search English and Arabic product names
  if (query.search?.trim()) {
    const search = query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

    filter.$or = [
      { "name.en": { $regex: search, $options: "i" } },
      { "name.ar": { $regex: search, $options: "i" } },
    ];
  }

  // Category filter
  if (query.category) {
    if (!mongoose.isValidObjectId(query.category)) {
      throw new Error("Invalid category ID");
    }

    filter.category = query.category;
  }

  // Price filter
  const minPrice =
    query.minPrice !== undefined && query.minPrice !== ""
      ? Number(query.minPrice)
      : undefined;

  const maxPrice =
    query.maxPrice !== undefined && query.maxPrice !== ""
      ? Number(query.maxPrice)
      : undefined;

  if (
    (minPrice !== undefined && (!Number.isFinite(minPrice) || minPrice < 0)) ||
    (maxPrice !== undefined && (!Number.isFinite(maxPrice) || maxPrice < 0))
  ) {
    throw new Error("Invalid price range");
  }

  if (minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice) {
    throw new Error("Minimum price cannot exceed maximum price");
  }

  if (minPrice !== undefined || maxPrice !== undefined) {
    filter.price = {};

    if (minPrice !== undefined) filter.price.$gte = minPrice;
    if (maxPrice !== undefined) filter.price.$lte = maxPrice;
  }

  // Sorting: only allow supported fields
  const allowedSortFields = ["price", "createdAt"];
  const sortField = allowedSortFields.includes(query.sort)
    ? query.sort
    : "createdAt";

  const sortOrder = query.order === "asc" ? 1 : -1;
  const sort = { [sortField]: sortOrder };

  const [products, total] = await Promise.all([
    Product.find(filter)
      .populate("category", "name slug")
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .lean(),

    Product.countDocuments(filter),
  ]);

  return {
    products,
    pagination: {
      total,
      page,
      limit,
      pages: Math.ceil(total / limit),
    },
  };
};

export const getProductBySlug = async (slug) => {
  const product = await Product.findOne({ slug })
    .populate("category", "name slug")
    .lean();

  if (!product) {
    throw new Error("Product not found");
  }

  return product;
};

export const getFeaturedProducts = async () => {
  return await Product.find({ isFeatured: true }).limit(8).lean();
};

export const createProduct = async (data) => {
  if (data.category && !mongoose.isValidObjectId(data.category)) {
    throw new Error("Invalid category ID");
  }

  const product = await Product.create(data);

  return product;
};

export const updateProduct = async (id, data) => {
  if (!mongoose.isValidObjectId(id)) {
    throw new Error("Invalid product ID");
  }

  if (data.category && !mongoose.isValidObjectId(data.category)) {
    throw new Error("Invalid category ID");
  }

  const product = await Product.findByIdAndUpdate(id, data, {
    new: true,
    runValidators: true,
  });

  if (!product) {
    throw new Error("Product not found");
  }

  return product;
};

export const deleteProduct = async (id) => {
  if (!mongoose.isValidObjectId(id)) {
    throw new Error("Invalid product ID");
  }

  const product = await Product.findByIdAndDelete(id);

  if (!product) {
    throw new Error("Product not found");
  }

  return product;
};

export const debugProductDatabase = async () => {
  return {
    database: mongoose.connection.name,
    collection: Product.collection.name,
    productCount: await Product.countDocuments({}),
  };
};

// export default CategoryManagement;
import { useCallback, useEffect, useState } from "react";
import { FaEdit, FaPlus, FaTrash } from "react-icons/fa";
import categoryService from "../../../services/categoryService";

const emptyCategory = {
  id: null,
  name: "",
  description: "",
  isActive: true,
};

const emptySubCategory = {
  id: null,
  categoryId: "",
  parentSubCategoryId: "",
  name: "",
  description: "",
  isActive: true,
};

const inputStyle = {
  width: "100%",
  boxSizing: "border-box",
  padding: "10px 12px",
  color: "var(--text)",
  background: "var(--surface2)",
  border: "1px solid var(--border)",
  borderRadius: 8,
  font: "inherit",
};

const buttonStyle = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 8,
  padding: "10px 14px",
  color: "#fff",
  background: "var(--accent)",
  border: 0,
  borderRadius: 8,
  fontWeight: 600,
  cursor: "pointer",
};

function getCategoryId(item) {
  return item?.CategoryId ?? item?.categoryId ?? item?.Id ?? item?.id;
}

function getSubCategoryId(item) {
  return (
    item?.SubCategoryId ??
    item?.subCategoryId ??
    item?.Id ??
    item?.id
  );
}

function getName(item) {
  return (
    item?.CategoryName ??
    item?.categoryName ??
    item?.SubCategoryName ??
    item?.subCategoryName ??
    item?.Name ??
    item?.name ??
    ""
  );
}

function getSubCategories(item) {
  const rows =
    item?.SubCategories ??
    item?.subCategories ??
    item?.Subcategories ??
    item?.subcategories ??
    [];

  return Array.isArray(rows) ? rows : [];
}

function getParentSubCategoryId(item) {
  return (
    item?.ParentSubCategoryId ??
    item?.parentSubCategoryId ??
    null
  );
}

function getDescription(item) {
  return item?.Description ?? item?.description ?? "";
}

function getIsActive(item) {
  return item?.IsActive ?? item?.isActive ?? true;
}

function getDescendantIds(subCategory) {
  const ids = new Set();

  function collect(item) {
    const children = getSubCategories(item);

    children.forEach((child) => {
      ids.add(String(getSubCategoryId(child)));
      collect(child);
    });
  }

  collect(subCategory);

  return ids;
}

function CategoryManagement() {
  const [categories, setCategories] = useState([]);

  const [categoryForm, setCategoryForm] = useState(emptyCategory);
  const [subCategoryForm, setSubCategoryForm] = useState(emptySubCategory);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadCategories = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const rows = await categoryService.getCategories();
      setCategories(Array.isArray(rows) ? rows : []);
    } catch (loadError) {
      console.error("Failed to load categories:", loadError);
      setError("Unable to load categories. Check the category API.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  // Flatten the nested subcategories for the parent dropdown.
  const getFlattenedSubCategories = (category) => {
    const result = [];

    function flatten(items, level = 0) {
      items.forEach((item) => {
        result.push({
          ...item,
          level,
        });

        flatten(getSubCategories(item), level + 1);
      });
    }

    flatten(getSubCategories(category));

    return result;
  };

  const saveCategory = async (event) => {
    event.preventDefault();

    if (!categoryForm.name.trim()) return;

    setSaving(true);
    setError("");
    setNotice("");

    const payload = {
      CategoryName: categoryForm.name.trim(),
      Description: categoryForm.description.trim(),
      IsActive: categoryForm.isActive,
    };

    try {
      if (categoryForm.id) {
        await categoryService.updateCategory(categoryForm.id, payload);
        setNotice("Category updated successfully.");
      } else {
        await categoryService.createCategory(payload);
        setNotice("Category created successfully.");
      }

      setCategoryForm(emptyCategory);
      await loadCategories();
    } catch (saveError) {
      console.error("Failed to save category:", saveError);
      setError(
        saveError.response?.data?.message ||
          "Unable to save category."
      );
    } finally {
      setSaving(false);
    }
  };

  const saveSubCategory = async (event) => {
    event.preventDefault();

    if (!subCategoryForm.categoryId || !subCategoryForm.name.trim()) {
      return;
    }

    setSaving(true);
    setError("");
    setNotice("");

    const payload = {
      CategoryId: Number(subCategoryForm.categoryId),

      ParentSubCategoryId: subCategoryForm.parentSubCategoryId
        ? Number(subCategoryForm.parentSubCategoryId)
        : null,

      SubCategoryName: subCategoryForm.name.trim(),
      Description: subCategoryForm.description.trim(),
      IsActive: subCategoryForm.isActive,
    };

    try {
      if (subCategoryForm.id) {
        await categoryService.updateSubCategory(
          subCategoryForm.id,
          payload
        );

        setNotice("Subcategory updated successfully.");
      } else {
        await categoryService.createSubCategory(payload);
        setNotice("Subcategory created successfully.");
      }

      setSubCategoryForm(emptySubCategory);
      await loadCategories();
    } catch (saveError) {
      console.error("Failed to save subcategory:", saveError);

      setError(
        saveError.response?.data?.message ||
          "Unable to save subcategory."
      );
    } finally {
      setSaving(false);
    }
  };

  const deleteCategory = async (category) => {
    if (
      !window.confirm(
        `Delete category "${getName(category)}"?`
      )
    ) {
      return;
    }

    try {
      setError("");
      setNotice("");

      await categoryService.deleteCategory(getCategoryId(category));

      setNotice("Category deleted successfully.");
      await loadCategories();
    } catch (deleteError) {
      console.error("Failed to delete category:", deleteError);

      setError(
        deleteError.response?.data?.message ||
          "Unable to delete category."
      );
    }
  };

  const deleteSubCategory = async (subCategory) => {
    if (
      !window.confirm(
        `Delete "${getName(subCategory)}" and its child subcategories?`
      )
    ) {
      return;
    }

    try {
      setError("");
      setNotice("");

      await categoryService.deleteSubCategory(
        getSubCategoryId(subCategory)
      );

      setNotice("Subcategory deleted successfully.");
      await loadCategories();
    } catch (deleteError) {
      console.error("Failed to delete subcategory:", deleteError);

      setError(
        deleteError.response?.data?.message ||
          "Unable to delete subcategory."
      );
    }
  };

  const editCategory = (category) => {
    setCategoryForm({
      id: getCategoryId(category),
      name: getName(category),
      description: getDescription(category),
      isActive: getIsActive(category),
    });

    setSubCategoryForm(emptySubCategory);
  };

  const editSubCategory = (subCategory, category) => {
    setSubCategoryForm({
      id: getSubCategoryId(subCategory),
      categoryId: String(getCategoryId(category)),
      parentSubCategoryId: getParentSubCategoryId(subCategory)
        ? String(getParentSubCategoryId(subCategory))
        : "",
      name: getName(subCategory),
      description: getDescription(subCategory),
      isActive: getIsActive(subCategory),
    });

    setCategoryForm(emptyCategory);
  };

  // Recursive rendering of nested subcategories.
  const renderSubCategoryTree = (items, category, level = 0) => {
    if (!items || items.length === 0) return null;

    return (
      <div
        style={{
          marginLeft: level === 0 ? 0 : 24,
          marginTop: 8,
          borderLeft: level > 0 ? "2px solid var(--border)" : "none",
          paddingLeft: level > 0 ? 12 : 0,
        }}
      >
        {items.map((subCategory) => (
          <div
            key={getSubCategoryId(subCategory)}
            style={{
              marginBottom: 10,
              padding: 12,
              background: "var(--surface2)",
              borderRadius: 10,
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 10,
                flexWrap: "wrap",
              }}
            >
              <div>
                <strong>{getName(subCategory)}</strong>

                <div
                  style={{
                    color: "var(--text2)",
                    fontSize: 12,
                    marginTop: 4,
                  }}
                >
                  {getDescription(subCategory) || "No description"} ·{" "}
                  {getIsActive(subCategory) ? "Active" : "Inactive"}
                </div>
              </div>

              <div style={{ display: "flex", gap: 8 }}>
                <button
                  type="button"
                  onClick={() => editSubCategory(subCategory, category)}
                  style={{
                    ...buttonStyle,
                    padding: 8,
                  }}
                  aria-label={`Edit ${getName(subCategory)}`}
                >
                  <FaEdit />
                </button>

                <button
                  type="button"
                  onClick={() => deleteSubCategory(subCategory)}
                  style={{
                    ...buttonStyle,
                    padding: 8,
                    background: "#dc2626",
                  }}
                  aria-label={`Delete ${getName(subCategory)}`}
                >
                  <FaTrash />
                </button>
              </div>
            </div>

            {renderSubCategoryTree(
              getSubCategories(subCategory),
              category,
              level + 1
            )}
          </div>
        ))}
      </div>
    );
  };

  return (
    <main
      style={{
        padding: 32,
        maxWidth: 1200,
        margin: "0 auto",
      }}
    >
      <header style={{ marginBottom: 24 }}>
        <p
          style={{
            color: "var(--accent)",
            textTransform: "uppercase",
            letterSpacing: 1,
            fontSize: 12,
            fontWeight: 700,
            margin: "0 0 8px",
          }}
        >
          Catalogue setup
        </p>

        <h1 style={{ margin: 0, fontSize: 28 }}>
          Categories &amp; subcategories
        </h1>

        <p style={{ color: "var(--text2)", marginBottom: 0 }}>
          Manage categories and nested subcategories for products.
        </p>
      </header>

      {error && (
        <div
          role="alert"
          style={{
            padding: 12,
            marginBottom: 16,
            color: "#b91c1c",
            background: "#fee2e2",
            borderRadius: 8,
          }}
        >
          {error}
        </div>
      )}

      {notice && (
        <div
          role="status"
          style={{
            padding: 12,
            marginBottom: 16,
            color: "#166534",
            background: "#dcfce7",
            borderRadius: 8,
          }}
        >
          {notice}
        </div>
      )}

      {/* Forms */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
          gap: 20,
          marginBottom: 24,
        }}
      >
        {/* Category form */}
        <form
          onSubmit={saveCategory}
          style={{
            padding: 20,
            background: "var(--surface)",
            border: "1px solid var(--border)",
            borderRadius: 12,
          }}
        >
          <h2 style={{ fontSize: 18, marginTop: 0 }}>
            {categoryForm.id ? "Edit category" : "Create category"}
          </h2>

          <label htmlFor="category-name">Category name</label>

          <input
            id="category-name"
            required
            maxLength={100}
            value={categoryForm.name}
            onChange={(event) =>
              setCategoryForm((form) => ({
                ...form,
                name: event.target.value,
              }))
            }
            style={{ ...inputStyle, margin: "6px 0 14px" }}
          />

          <label htmlFor="category-description">Description</label>

          <textarea
            id="category-description"
            rows={3}
            value={categoryForm.description}
            onChange={(event) =>
              setCategoryForm((form) => ({
                ...form,
                description: event.target.value,
              }))
            }
            style={{
              ...inputStyle,
              margin: "6px 0 14px",
              resize: "vertical",
            }}
          />

          <label
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              marginBottom: 16,
            }}
          >
            <input
              type="checkbox"
              checked={categoryForm.isActive}
              onChange={(event) =>
                setCategoryForm((form) => ({
                  ...form,
                  isActive: event.target.checked,
                }))
              }
            />
            Active
          </label>

          <div style={{ display: "flex", gap: 10 }}>
            <button
              type="submit"
              disabled={saving}
              style={buttonStyle}
            >
              <FaPlus />
              {saving
                ? "Saving..."
                : categoryForm.id
                  ? "Save category"
                  : "Create category"}
            </button>

            {categoryForm.id && (
              <button
                type="button"
                onClick={() => setCategoryForm(emptyCategory)}
                style={{
                  ...buttonStyle,
                  color: "var(--text)",
                  background: "var(--surface2)",
                }}
              >
                Cancel
              </button>
            )}
          </div>
        </form>

        {/* Subcategory form */}
        <form
          onSubmit={saveSubCategory}
          style={{
            padding: 20,
            background: "var(--surface)",
            border: "1px solid var(--border)",
            borderRadius: 12,
          }}
        >
          <h2 style={{ fontSize: 18, marginTop: 0 }}>
            {subCategoryForm.id
              ? "Edit subcategory"
              : "Create subcategory"}
          </h2>

          <label htmlFor="subcategory-category">
            Category
          </label>

          <select
            id="subcategory-category"
            required
            value={subCategoryForm.categoryId}
            onChange={(event) =>
              setSubCategoryForm((form) => ({
                ...form,
                categoryId: event.target.value,
                parentSubCategoryId: "",
              }))
            }
            style={{ ...inputStyle, margin: "6px 0 14px" }}
          >
            <option value="">Select category</option>

            {categories.map((category) => (
              <option
                key={getCategoryId(category)}
                value={getCategoryId(category)}
              >
                {getName(category)}
              </option>
            ))}
          </select>

          <label htmlFor="subcategory-parent">
            Parent subcategory (optional)
          </label>

          <select
            id="subcategory-parent"
            value={subCategoryForm.parentSubCategoryId}
            onChange={(event) =>
              setSubCategoryForm((form) => ({
                ...form,
                parentSubCategoryId: event.target.value,
              }))
            }
            style={{ ...inputStyle, margin: "6px 0 14px" }}
          >
            <option value="">None (direct under category)</option>

            {categories
              .filter(
                (category) =>
                  String(getCategoryId(category)) ===
                  String(subCategoryForm.categoryId)
              )
              .flatMap((category) => getFlattenedSubCategories(category))
              .filter((item) => {
                if (!subCategoryForm.id) return true;

                const currentId = String(subCategoryForm.id);

                if (
                  String(getSubCategoryId(item)) === currentId
                ) {
                  return false;
                }

                // Prevent selecting a descendant as its own parent.
                const currentItem = findSubCategoryById(
                  categories,
                  subCategoryForm.categoryId,
                  subCategoryForm.id
                );

                if (!currentItem) return true;

                const descendantIds = getDescendantIds(currentItem);

                return !descendantIds.has(
                  String(getSubCategoryId(item))
                );
              })
              .map((item) => (
                <option
                  key={getSubCategoryId(item)}
                  value={getSubCategoryId(item)}
                >
                  {"— ".repeat(item.level)}
                  {getName(item)}
                </option>
              ))}
          </select>

          <label htmlFor="subcategory-name">
            Subcategory name
          </label>

          <input
            id="subcategory-name"
            required
            maxLength={100}
            value={subCategoryForm.name}
            onChange={(event) =>
              setSubCategoryForm((form) => ({
                ...form,
                name: event.target.value,
              }))
            }
            style={{ ...inputStyle, margin: "6px 0 14px" }}
          />

          <label htmlFor="subcategory-description">
            Description
          </label>

          <textarea
            id="subcategory-description"
            rows={3}
            value={subCategoryForm.description}
            onChange={(event) =>
              setSubCategoryForm((form) => ({
                ...form,
                description: event.target.value,
              }))
            }
            style={{
              ...inputStyle,
              margin: "6px 0 14px",
              resize: "vertical",
            }}
          />

          <label
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              marginBottom: 16,
            }}
          >
            <input
              type="checkbox"
              checked={subCategoryForm.isActive}
              onChange={(event) =>
                setSubCategoryForm((form) => ({
                  ...form,
                  isActive: event.target.checked,
                }))
              }
            />
            Active
          </label>

          <div style={{ display: "flex", gap: 10 }}>
            <button
              type="submit"
              disabled={saving || categories.length === 0}
              style={buttonStyle}
            >
              <FaPlus />
              {saving
                ? "Saving..."
                : subCategoryForm.id
                  ? "Save subcategory"
                  : "Create subcategory"}
            </button>

            {subCategoryForm.id && (
              <button
                type="button"
                onClick={() => setSubCategoryForm(emptySubCategory)}
                style={{
                  ...buttonStyle,
                  color: "var(--text)",
                  background: "var(--surface2)",
                }}
              >
                Cancel
              </button>
            )}
          </div>
        </form>
      </div>

      {/* Category hierarchy */}
      <section
        style={{
          background: "var(--surface)",
          border: "1px solid var(--border)",
          borderRadius: 12,
          overflow: "hidden",
        }}
      >
        <div
          style={{
            padding: "16px 20px",
            borderBottom: "1px solid var(--border)",
          }}
        >
          <h2 style={{ margin: 0, fontSize: 18 }}>
            Catalogue hierarchy
          </h2>
        </div>

        {loading ? (
          <p style={{ padding: 20 }}>Loading categories...</p>
        ) : categories.length === 0 ? (
          <p style={{ padding: 20 }}>
            No categories have been created yet.
          </p>
        ) : (
          categories.map((category) => (
            <article
              key={getCategoryId(category)}
              style={{
                padding: 20,
                borderBottom: "1px solid var(--border)",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  gap: 12,
                  alignItems: "flex-start",
                  flexWrap: "wrap",
                }}
              >
                <div>
                  <h3
                    style={{
                      margin: "0 0 4px",
                      fontSize: 20,
                    }}
                  >
                    {getName(category)}
                  </h3>

                  <p
                    style={{
                      margin: 0,
                      color: "var(--text2)",
                      fontSize: 13,
                    }}
                  >
                    {getDescription(category) || "No description"} ·{" "}
                    {getIsActive(category) ? "Active" : "Inactive"}
                  </p>
                </div>

                <div style={{ display: "flex", gap: 8 }}>
                  <button
                    type="button"
                    onClick={() => editCategory(category)}
                    style={{ ...buttonStyle, padding: 9 }}
                  >
                    <FaEdit />
                  </button>

                  <button
                    type="button"
                    onClick={() => deleteCategory(category)}
                    style={{
                      ...buttonStyle,
                      padding: 9,
                      background: "#dc2626",
                    }}
                  >
                    <FaTrash />
                  </button>
                </div>
              </div>

              {renderSubCategoryTree(
                getSubCategories(category),
                category
              )}
            </article>
          ))
        )}
      </section>
    </main>
  );
}

// Search the complete nested tree for the currently edited subcategory.
function findSubCategoryById(categories, categoryId, subCategoryId) {
  const category = categories.find(
    (item) => String(getCategoryId(item)) === String(categoryId)
  );

  if (!category) return null;

  function search(items) {
    for (const item of items) {
      if (
        String(getSubCategoryId(item)) === String(subCategoryId)
      ) {
        return item;
      }

      const found = search(getSubCategories(item));

      if (found) return found;
    }

    return null;
  }

  return search(getSubCategories(category));
}

export default CategoryManagement;
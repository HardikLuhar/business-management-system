"use client";

import { useEffect, useState, useCallback } from "react";
import {
  Plus,
  Search,
  Edit3,
  Trash2,
  X,
  Check,
  UtensilsCrossed,
  Filter,
  ToggleLeft,
  ToggleRight,
} from "lucide-react";
import { useToast } from "@/components/Toast";
import { GujaratiTextInput } from "@/components/GujaratiTextInput";

interface SubCategory {
  id: number;
  name: string;
  _count: { foodItems: number };
}

interface Category {
  id: number;
  name: string;
  subCategories: SubCategory[];
}

interface FoodItem {
  id: number;
  gujaratiName: string;
  englishName: string | null;
  isActive: boolean;
  categoryId: number;
  subCategoryId: number | null;
  category: { id: number; name: string };
  subCategory: { id: number; name: string } | null;
}

export default function FoodItemsPage() {
  const [items, setItems] = useState<FoodItem[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filterCategory, setFilterCategory] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [editItem, setEditItem] = useState<FoodItem | null>(null);
  const { showToast } = useToast();

  // Form state
  const [formGujarati, setFormGujarati] = useState("");
  const [formEnglish, setFormEnglish] = useState("");
  const [formCategory, setFormCategory] = useState("");
  const [formSubCategory, setFormSubCategory] = useState("");
  const [formActive, setFormActive] = useState(true);

  const fetchItems = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (search) params.set("search", search);
      if (filterCategory) params.set("categoryId", filterCategory);
      const res = await fetch(`/api/food-items?${params}`);
      const data = await res.json();
      setItems(data);
    } catch {
      showToast("Failed to load food items", "error");
    }
    setLoading(false);
  }, [search, filterCategory, showToast]);

  useEffect(() => {
    let active = true;
    fetch("/api/categories")
      .then((res) => res.json())
      .then((data) => {
        if (active) setCategories(data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Debounced search (also handles initial load cleanly)
  useEffect(() => {
    const timer = setTimeout(() => fetchItems(), 200);
    return () => clearTimeout(timer);
  }, [search, filterCategory, fetchItems]);

  // Get sub-categories for selected category in form
  const selectedCategoryObj = categories.find(
    (c) => c.id.toString() === formCategory
  );
  const availableSubCategories = selectedCategoryObj?.subCategories || [];

  const openAddModal = () => {
    setEditItem(null);
    setFormGujarati("");
    setFormEnglish("");
    setFormCategory(categories[0]?.id.toString() || "");
    setFormSubCategory("");
    setFormActive(true);
    setShowModal(true);
  };

  const openEditModal = (item: FoodItem) => {
    setEditItem(item);
    setFormGujarati(item.gujaratiName);
    setFormEnglish(item.englishName || "");
    setFormCategory(item.categoryId.toString());
    setFormSubCategory(item.subCategoryId?.toString() || "");
    setFormActive(item.isActive);
    setShowModal(true);
  };

  const saveItem = async () => {
    if (!formGujarati.trim() || !formCategory) return;

    const payload = {
      gujaratiName: formGujarati.trim(),
      englishName: formEnglish.trim() || null,
      categoryId: formCategory,
      subCategoryId: formSubCategory || null,
      isActive: formActive,
    };

    try {
      if (editItem) {
        await fetch(`/api/food-items/${editItem.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        showToast("Food item updated!");
      } else {
        await fetch("/api/food-items", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        showToast("Food item added!");
      }
      setShowModal(false);
      fetchItems();
    } catch {
      showToast("Failed to save food item", "error");
    }
  };

  const deleteItem = async (id: number, name: string) => {
    if (!confirm(`Delete "${name}"?`)) return;
    try {
      await fetch(`/api/food-items/${id}`, { method: "DELETE" });
      showToast("Food item deleted!");
      fetchItems();
    } catch {
      showToast("Failed to delete", "error");
    }
  };

  const toggleActive = async (item: FoodItem) => {
    try {
      await fetch(`/api/food-items/${item.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...item, isActive: !item.isActive }),
      });
      fetchItems();
    } catch {
      showToast("Failed to update", "error");
    }
  };

  return (
    <div className="p-8 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <div className="w-2 h-8 rounded-full bg-gradient-to-b from-emerald-400 to-emerald-600" />
            <h1 className="text-2xl font-bold text-white">Food Items</h1>
          </div>
          <p className="text-surface-200 ml-5 text-sm">
            Manage your complete food item database ({items.length} items)
          </p>
        </div>
        <button onClick={openAddModal} className="btn-primary">
          <Plus size={16} />
          Add Food Item
        </button>
      </div>

      {/* Search & Filter Bar */}
      <div className="glass-card p-4 mb-6 flex items-center gap-4">
        <GujaratiTextInput
          wrapperClassName="relative flex-1"
          leadingIcon={
            <Search
              size={16}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-surface-300"
            />
          }
          value={search}
          onValueChange={setSearch}
          className="form-input pl-10"
          placeholder="Search food items... (Gujarati or English)"
        />
        <div className="relative">
          <Filter
            size={16}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-surface-300"
          />
          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            className="form-input pl-10 pr-8 min-w-[180px] appearance-none cursor-pointer"
          >
            <option value="">All Categories</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Items Table */}
      {loading ? (
        <div className="text-center py-12 text-surface-200">Loading...</div>
      ) : items.length === 0 ? (
        <div className="empty-state glass-card">
          <UtensilsCrossed size={48} className="mx-auto mb-4 text-surface-300" />
          <h3 className="text-lg font-semibold text-white mb-2">No food items found</h3>
          <p className="text-surface-200 text-sm">
            {search || filterCategory
              ? "Try adjusting your search or filter"
              : "Add your first food item to get started"}
          </p>
        </div>
      ) : (
        <div className="glass-card overflow-hidden">
          <table className="data-table">
            <thead>
              <tr>
                <th>Gujarati Name</th>
                <th>English Name</th>
                <th>Category</th>
                <th>Sub-Category</th>
                <th>Status</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id}>
                  <td className="font-medium">{item.gujaratiName}</td>
                  <td className="text-surface-200">{item.englishName || "—"}</td>
                  <td>
                    <span className="badge badge-sent">{item.category.name}</span>
                  </td>
                  <td>
                    {item.subCategory ? (
                      <span className="text-xs text-amber-400/80 bg-amber-500/10 px-2 py-0.5 rounded-full">
                        {item.subCategory.name}
                      </span>
                    ) : (
                      <span className="text-surface-400 text-xs">—</span>
                    )}
                  </td>
                  <td>
                    <button
                      onClick={() => toggleActive(item)}
                      className="flex items-center gap-1.5 cursor-pointer"
                    >
                      {item.isActive ? (
                        <>
                          <ToggleRight size={20} className="text-green-400" />
                          <span className="text-green-400 text-xs font-medium">Active</span>
                        </>
                      ) : (
                        <>
                          <ToggleLeft size={20} className="text-surface-300" />
                          <span className="text-surface-300 text-xs font-medium">Inactive</span>
                        </>
                      )}
                    </button>
                  </td>
                  <td>
                    <div className="flex items-center gap-1 justify-end">
                      <button onClick={() => openEditModal(item)} className="btn-icon">
                        <Edit3 size={14} />
                      </button>
                      <button
                        onClick={() => deleteItem(item.id, item.gujaratiName)}
                        className="btn-icon text-red-400"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Add/Edit Modal */}
      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-lg font-semibold text-white">
                {editItem ? "Edit Food Item" : "Add Food Item"}
              </h2>
              <button onClick={() => setShowModal(false)} className="btn-icon">
                <X size={16} />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="form-label">
                  Gujarati Name <span className="text-red-400">*</span>
                </label>
                <GujaratiTextInput
                  value={formGujarati}
                  onValueChange={setFormGujarati}
                  className="form-input"
                  placeholder="e.g. પનીર ટિકા"
                  autoFocus
                />
              </div>
              <div>
                <label className="form-label">English Name (Optional)</label>
                <input
                  value={formEnglish}
                  onChange={(e) => setFormEnglish(e.target.value)}
                  className="form-input"
                  placeholder="e.g. Paneer Tikka"
                />
              </div>
              <div>
                <label className="form-label">
                  Category <span className="text-red-400">*</span>
                </label>
                <select
                  value={formCategory}
                  onChange={(e) => {
                    setFormCategory(e.target.value);
                    setFormSubCategory(""); // Reset sub-category when category changes
                  }}
                  className="form-input appearance-none cursor-pointer"
                >
                  <option value="">Select Category</option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>
              {/* Sub-category dropdown — only shown if the selected category has sub-categories */}
              {availableSubCategories.length > 0 && (
                <div>
                  <label className="form-label">Sub-Category (Optional)</label>
                  <select
                    value={formSubCategory}
                    onChange={(e) => setFormSubCategory(e.target.value)}
                    className="form-input appearance-none cursor-pointer"
                  >
                    <option value="">No Sub-Category</option>
                    {availableSubCategories.map((sub) => (
                      <option key={sub.id} value={sub.id}>
                        {sub.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div className="flex items-center gap-3">
                <label className="form-label mb-0">Active</label>
                <button
                  type="button"
                  onClick={() => setFormActive(!formActive)}
                  className="cursor-pointer"
                >
                  {formActive ? (
                    <ToggleRight size={28} className="text-green-400" />
                  ) : (
                    <ToggleLeft size={28} className="text-surface-300" />
                  )}
                </button>
              </div>
            </div>

            <div className="flex justify-end gap-3 mt-6">
              <button onClick={() => setShowModal(false)} className="btn-secondary">
                Cancel
              </button>
              <button onClick={saveItem} className="btn-primary">
                <Check size={16} />
                {editItem ? "Update" : "Add Item"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

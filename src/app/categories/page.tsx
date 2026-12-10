"use client";

import { useEffect, useState, useCallback } from "react";
import {
  Plus,
  Edit3,
  Trash2,
  GripVertical,
  ChevronUp,
  ChevronDown,
  X,
  Check,
  Layers,
  ChevronRight,
  FolderOpen,
} from "lucide-react";
import { useToast } from "@/components/Toast";
import { GujaratiTextInput } from "@/components/GujaratiTextInput";

interface SubCategory {
  id: number;
  name: string;
  orderIndex: number;
  categoryId: number;
  _count: { foodItems: number };
}

interface Category {
  id: number;
  name: string;
  orderIndex: number;
  _count: { foodItems: number };
  subCategories: SubCategory[];
}

export default function CategoriesPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [newName, setNewName] = useState("");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editName, setEditName] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const { showToast } = useToast();

  // Sub-category state
  const [expandedCatId, setExpandedCatId] = useState<number | null>(null);
  const [showAddSub, setShowAddSub] = useState<number | null>(null); // categoryId
  const [newSubName, setNewSubName] = useState("");
  const [editingSubId, setEditingSubId] = useState<number | null>(null);
  const [editSubName, setEditSubName] = useState("");

  const fetchCategories = useCallback(async () => {
    try {
      const res = await fetch("/api/categories");
      const data = await res.json();
      setCategories(data);
    } catch {
      showToast("Failed to load categories", "error");
    }
    setLoading(false);
  }, [showToast]);

  useEffect(() => {
    let active = true;
    fetch("/api/categories")
      .then((res) => res.json())
      .then((data) => {
        if (active) {
          setCategories(data);
          setLoading(false);
        }
      })
      .catch(() => {
        if (active) {
          showToast("Failed to load categories", "error");
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [showToast]);

  const addCategory = async () => {
    if (!newName.trim()) return;
    try {
      const res = await fetch("/api/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newName.trim() }),
      });
      if (res.ok) {
        showToast("Category added!");
        setNewName("");
        setShowAdd(false);
        fetchCategories();
      }
    } catch {
      showToast("Failed to add category", "error");
    }
  };

  const updateCategory = async (id: number) => {
    if (!editName.trim()) return;
    try {
      await fetch("/api/categories", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, name: editName.trim() }),
      });
      showToast("Category updated!");
      setEditingId(null);
      fetchCategories();
    } catch {
      showToast("Failed to update category", "error");
    }
  };

  const deleteCategory = async (id: number, name: string) => {
    if (!confirm(`Delete category "${name}"? All sub-categories and food items in this category will also be deleted.`))
      return;
    try {
      await fetch(`/api/categories/${id}`, { method: "DELETE" });
      showToast("Category deleted!");
      fetchCategories();
    } catch {
      showToast("Failed to delete category", "error");
    }
  };

  const moveCategory = async (index: number, direction: "up" | "down") => {
    const newCategories = [...categories];
    const swapIndex = direction === "up" ? index - 1 : index + 1;
    if (swapIndex < 0 || swapIndex >= newCategories.length) return;

    [newCategories[index], newCategories[swapIndex]] = [newCategories[swapIndex], newCategories[index]];

    const orders = newCategories.map((cat, i) => ({ id: cat.id, orderIndex: i }));
    setCategories(newCategories);

    try {
      await fetch("/api/categories", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orders }),
      });
    } catch {
      showToast("Failed to reorder", "error");
      fetchCategories();
    }
  };

  // Sub-category CRUD
  const addSubCategory = async (categoryId: number) => {
    if (!newSubName.trim()) return;
    try {
      const res = await fetch("/api/sub-categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newSubName.trim(), categoryId }),
      });
      if (res.ok) {
        showToast("Sub-category added!");
        setNewSubName("");
        setShowAddSub(null);
        fetchCategories();
      }
    } catch {
      showToast("Failed to add sub-category", "error");
    }
  };

  const updateSubCategory = async (id: number) => {
    if (!editSubName.trim()) return;
    try {
      await fetch("/api/sub-categories", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, name: editSubName.trim() }),
      });
      showToast("Sub-category updated!");
      setEditingSubId(null);
      fetchCategories();
    } catch {
      showToast("Failed to update sub-category", "error");
    }
  };

  const deleteSubCategory = async (id: number, name: string) => {
    if (!confirm(`Delete sub-category "${name}"? Food items will remain in the parent category.`))
      return;
    try {
      await fetch(`/api/sub-categories/${id}`, { method: "DELETE" });
      showToast("Sub-category deleted!");
      fetchCategories();
    } catch {
      showToast("Failed to delete sub-category", "error");
    }
  };

  const moveSubCategory = async (categoryId: number, subIndex: number, direction: "up" | "down") => {
    const cat = categories.find((c) => c.id === categoryId);
    if (!cat) return;
    const subs = [...cat.subCategories];
    const swapIndex = direction === "up" ? subIndex - 1 : subIndex + 1;
    if (swapIndex < 0 || swapIndex >= subs.length) return;

    [subs[subIndex], subs[swapIndex]] = [subs[swapIndex], subs[subIndex]];
    const orders = subs.map((s, i) => ({ id: s.id, orderIndex: i }));

    // Optimistic update
    setCategories((prev) =>
      prev.map((c) => (c.id === categoryId ? { ...c, subCategories: subs } : c))
    );

    try {
      await fetch("/api/sub-categories", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orders }),
      });
    } catch {
      showToast("Failed to reorder", "error");
      fetchCategories();
    }
  };

  if (loading) {
    return (
      <div className="p-8 flex items-center justify-center h-full">
        <div className="text-surface-200">Loading categories...</div>
      </div>
    );
  }

  return (
    <div className="p-8 pb-32 max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <div className="w-2 h-8 rounded-full bg-gradient-to-b from-amber-400 to-amber-600" />
            <h1 className="text-2xl font-bold text-white">Categories</h1>
          </div>
          <p className="text-surface-200 ml-5 text-sm">
            Organize your food items into categories and sub-categories
          </p>
        </div>
        <button onClick={() => setShowAdd(true)} className="btn-primary">
          <Plus size={16} />
          Add Category
        </button>
      </div>

      {/* Add Category Inline */}
      {showAdd && (
        <div className="glass-card p-4 mb-4 flex items-start gap-3 animate-slide-up">
          <GujaratiTextInput
            wrapperClassName="relative flex-1 min-w-0"
            value={newName}
            onValueChange={setNewName}
            className="form-input w-full"
            placeholder="Category name (e.g. ગુજરાતી (Gujarati))"
            autoFocus
            onKeyDown={(e) => e.key === "Enter" && addCategory()}
          />
          <button onClick={addCategory} className="btn-primary">
            <Check size={16} />
            Add
          </button>
          <button
            onClick={() => {
              setShowAdd(false);
              setNewName("");
            }}
            className="btn-icon"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* Categories List */}
      {categories.length === 0 ? (
        <div className="empty-state glass-card">
          <Layers size={48} className="mx-auto mb-4 text-surface-300" />
          <h3 className="text-lg font-semibold text-white mb-2">No categories yet</h3>
          <p className="text-surface-200 text-sm">
            Add your first category to start organizing food items
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {categories.map((cat, index) => (
            <div key={cat.id} className="glass-card overflow-hidden">
              {/* Category Row */}
              <div className="p-4 flex items-center gap-4 group">
                <GripVertical size={18} className="text-surface-400 cursor-grab" />

                {editingId === cat.id ? (
                  <div className="flex-1 flex items-start gap-3">
                    <GujaratiTextInput
                      wrapperClassName="relative flex-1 min-w-0"
                      value={editName}
                      onValueChange={setEditName}
                      className="form-input w-full"
                      autoFocus
                      onKeyDown={(e) => {
                        if (e.key === "Enter") updateCategory(cat.id);
                        if (e.key === "Escape") setEditingId(null);
                      }}
                    />
                    <button onClick={() => updateCategory(cat.id)} className="btn-icon text-green-400">
                      <Check size={16} />
                    </button>
                    <button onClick={() => setEditingId(null)} className="btn-icon">
                      <X size={16} />
                    </button>
                  </div>
                ) : (
                  <>
                    {/* Expand toggle */}
                    <button
                      onClick={() =>
                        setExpandedCatId(expandedCatId === cat.id ? null : cat.id)
                      }
                      className="flex items-center gap-2 flex-1 text-left"
                    >
                      <ChevronRight
                        size={16}
                        className={`text-surface-300 transition-transform duration-200 ${
                          expandedCatId === cat.id ? "rotate-90" : ""
                        }`}
                      />
                      <div>
                        <h3 className="text-white font-medium">{cat.name}</h3>
                        <p className="text-surface-200 text-xs mt-0.5">
                          {cat._count.foodItems} items
                          {cat.subCategories.length > 0 && (
                            <span className="ml-2 text-brand-400">
                              • {cat.subCategories.length} sub-categories
                            </span>
                          )}
                        </p>
                      </div>
                    </button>

                    {/* Reorder buttons */}
                    <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button
                        onClick={() => moveCategory(index, "up")}
                        className="btn-icon"
                        disabled={index === 0}
                      >
                        <ChevronUp size={14} />
                      </button>
                      <button
                        onClick={() => moveCategory(index, "down")}
                        className="btn-icon"
                        disabled={index === categories.length - 1}
                      >
                        <ChevronDown size={14} />
                      </button>
                    </div>

                    {/* Edit / Delete */}
                    <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button
                        onClick={() => {
                          setEditingId(cat.id);
                          setEditName(cat.name);
                        }}
                        className="btn-icon"
                      >
                        <Edit3 size={14} />
                      </button>
                      <button
                        onClick={() => deleteCategory(cat.id, cat.name)}
                        className="btn-icon text-red-400"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </>
                )}
              </div>

              {/* Expanded: Sub-Categories */}
              {expandedCatId === cat.id && (
                <div className="border-t border-white/5 bg-surface-800/30">
                  {/* Sub-categories list */}
                  {cat.subCategories.length > 0 ? (
                    <div className="space-y-0">
                      {cat.subCategories.map((sub, subIdx) => (
                        <div
                          key={sub.id}
                          className="flex items-center gap-3 px-6 py-3 ml-8 border-b border-white/5 last:border-0 group/sub hover:bg-surface-700/30 transition-colors"
                        >
                          <FolderOpen size={14} className="text-amber-400/70 flex-shrink-0" />

                          {editingSubId === sub.id ? (
                            <div className="flex-1 flex items-start gap-2">
                              <GujaratiTextInput
                                wrapperClassName="relative flex-1 min-w-0"
                                value={editSubName}
                                onValueChange={setEditSubName}
                                className="form-input w-full text-sm"
                                autoFocus
                                onKeyDown={(e) => {
                                  if (e.key === "Enter") updateSubCategory(sub.id);
                                  if (e.key === "Escape") setEditingSubId(null);
                                }}
                              />
                              <button onClick={() => updateSubCategory(sub.id)} className="btn-icon text-green-400">
                                <Check size={14} />
                              </button>
                              <button onClick={() => setEditingSubId(null)} className="btn-icon">
                                <X size={14} />
                              </button>
                            </div>
                          ) : (
                            <>
                              <div className="flex-1 min-w-0">
                                <span className="text-sm text-white/90">{sub.name}</span>
                                <span className="text-xs text-surface-300 ml-2">
                                  ({sub._count.foodItems} items)
                                </span>
                              </div>

                              {/* Reorder sub */}
                              <div className="flex items-center gap-0.5 opacity-0 group-hover/sub:opacity-100 transition-opacity">
                                <button
                                  onClick={() => moveSubCategory(cat.id, subIdx, "up")}
                                  className="btn-icon !p-1"
                                  disabled={subIdx === 0}
                                >
                                  <ChevronUp size={12} />
                                </button>
                                <button
                                  onClick={() => moveSubCategory(cat.id, subIdx, "down")}
                                  className="btn-icon !p-1"
                                  disabled={subIdx === cat.subCategories.length - 1}
                                >
                                  <ChevronDown size={12} />
                                </button>
                              </div>

                              {/* Edit / Delete sub */}
                              <div className="flex items-center gap-0.5 opacity-0 group-hover/sub:opacity-100 transition-opacity">
                                <button
                                  onClick={() => {
                                    setEditingSubId(sub.id);
                                    setEditSubName(sub.name);
                                  }}
                                  className="btn-icon !p-1"
                                >
                                  <Edit3 size={12} />
                                </button>
                                <button
                                  onClick={() => deleteSubCategory(sub.id, sub.name)}
                                  className="btn-icon !p-1 text-red-400"
                                >
                                  <Trash2 size={12} />
                                </button>
                              </div>
                            </>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="px-6 py-4 ml-8 text-surface-300 text-xs italic">
                      No sub-categories yet
                    </div>
                  )}

                  {/* Add sub-category */}
                  {showAddSub === cat.id ? (
                    <div className="px-6 py-3 ml-8 flex items-start gap-2 border-t border-white/5">
                      <GujaratiTextInput
                        wrapperClassName="relative flex-1 min-w-0"
                        value={newSubName}
                        onValueChange={setNewSubName}
                        className="form-input w-full text-sm"
                        placeholder="Sub-category name (e.g. ફ્રેશ જ્યુસ (Fresh Juice))"
                        autoFocus
                        onKeyDown={(e) => e.key === "Enter" && addSubCategory(cat.id)}
                      />
                      <button onClick={() => addSubCategory(cat.id)} className="btn-primary text-xs py-1.5 px-3">
                        <Check size={14} />
                        Add
                      </button>
                      <button
                        onClick={() => {
                          setShowAddSub(null);
                          setNewSubName("");
                        }}
                        className="btn-icon"
                      >
                        <X size={14} />
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => setShowAddSub(cat.id)}
                      className="w-full px-6 py-3 ml-8 text-left text-xs text-brand-400 hover:text-brand-300 hover:bg-surface-700/30 transition-colors flex items-center gap-2 border-t border-white/5"
                    >
                      <Plus size={12} />
                      Add Sub-Category
                    </button>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

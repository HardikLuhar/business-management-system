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
import { PageHeader, Button, Input, EmptyState, Skeleton, useConfirm } from "@/components/ui";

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
  const confirm = useConfirm();

  const [expandedCatId, setExpandedCatId] = useState<number | null>(null);
  const [showAddSub, setShowAddSub] = useState<number | null>(null);
  const [newSubName, setNewSubName] = useState("");
  const [editingSubId, setEditingSubId] = useState<number | null>(null);
  const [editSubName, setEditSubName] = useState("");

  const fetchCategories = useCallback(async () => {
    try {
      const res = await fetch("/api/categories");
      const data = await res.json();
      setCategories(Array.isArray(data) ? data : []);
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
          setCategories(Array.isArray(data) ? data : []);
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
        showToast("Category added");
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
      showToast("Category updated");
      setEditingId(null);
      fetchCategories();
    } catch {
      showToast("Failed to update category", "error");
    }
  };

  const deleteCategory = async (id: number, name: string) => {
    const ok = await confirm({
      title: "Delete category",
      message: `Delete category "${name}"? All sub-categories and food items inside it will also be deleted.`,
      confirmLabel: "Delete category",
      tone: "danger",
    });
    if (!ok) return;
    try {
      await fetch(`/api/categories/${id}`, { method: "DELETE" });
      showToast("Category deleted");
      fetchCategories();
    } catch {
      showToast("Failed to delete category", "error");
    }
  };

  const moveCategory = async (index: number, direction: "up" | "down") => {
    const newCategories = [...categories];
    const swapIndex = direction === "up" ? index - 1 : index + 1;
    if (swapIndex < 0 || swapIndex >= newCategories.length) return;

    [newCategories[index], newCategories[swapIndex]] = [
      newCategories[swapIndex],
      newCategories[index],
    ];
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

  const addSubCategory = async (categoryId: number) => {
    if (!newSubName.trim()) return;
    try {
      const res = await fetch("/api/sub-categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newSubName.trim(), categoryId }),
      });
      if (res.ok) {
        showToast("Sub-category added");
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
      showToast("Sub-category updated");
      setEditingSubId(null);
      fetchCategories();
    } catch {
      showToast("Failed to update sub-category", "error");
    }
  };

  const deleteSubCategory = async (id: number, name: string) => {
    const ok = await confirm({
      title: "Delete sub-category",
      message: `Delete sub-category "${name}"? Food items will remain in the parent category.`,
      confirmLabel: "Delete",
      tone: "danger",
    });
    if (!ok) return;
    try {
      await fetch(`/api/sub-categories/${id}`, { method: "DELETE" });
      showToast("Sub-category deleted");
      fetchCategories();
    } catch {
      showToast("Failed to delete sub-category", "error");
    }
  };

  const moveSubCategory = async (
    categoryId: number,
    subIndex: number,
    direction: "up" | "down"
  ) => {
    const cat = categories.find((c) => c.id === categoryId);
    if (!cat) return;
    const subs = [...cat.subCategories];
    const swapIndex = direction === "up" ? subIndex - 1 : subIndex + 1;
    if (swapIndex < 0 || swapIndex >= subs.length) return;

    [subs[subIndex], subs[swapIndex]] = [subs[swapIndex], subs[subIndex]];
    const orders = subs.map((s, i) => ({ id: s.id, orderIndex: i }));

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

  return (
    <div className="p-5 sm:p-6 lg:p-8 pb-24 max-w-4xl mx-auto space-y-5">
      <PageHeader
        title="Categories"
        description="Organize your food items into ordered categories and sub-categories"
        actions={
          <Button variant="primary" size="sm" icon={<Plus size={15} />} onClick={() => setShowAdd(true)}>
            Add Category
          </Button>
        }
      />

      {showAdd && (
        <div className="card p-3.5 flex items-center gap-2.5 animate-slide-up">
          <Input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            className="flex-1"
            placeholder="Category name (e.g. ગુજરાતી (Gujarati))"
            autoFocus
            onKeyDown={(e) => e.key === "Enter" && addCategory()}
          />
          <Button variant="primary" size="sm" icon={<Check size={14} />} onClick={addCategory}>
            Add
          </Button>
          <button
            type="button"
            onClick={() => {
              setShowAdd(false);
              setNewName("");
            }}
            className="btn-icon"
            aria-label="Cancel"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {loading ? (
        <div className="card p-5 space-y-3">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
        </div>
      ) : categories.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={<Layers size={20} />}
            title="No categories yet"
            description="Add your first category to start organizing food items."
            action={
              <Button variant="primary" size="sm" icon={<Plus size={14} />} onClick={() => setShowAdd(true)}>
                Add Category
              </Button>
            }
          />
        </div>
      ) : (
        <div className="card overflow-hidden divide-y divide-line">
          {categories.map((cat, index) => {
            const expanded = expandedCatId === cat.id;
            return (
              <div key={cat.id}>
                <div className="px-4 py-3 flex items-center gap-3 group hover:bg-subtle/35 transition-colors">
                  <GripVertical size={16} className="text-ink-muted/60 shrink-0" />

                  {editingId === cat.id ? (
                    <div className="flex-1 flex items-center gap-2">
                      <Input
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        className="flex-1 !py-1.5"
                        autoFocus
                        onKeyDown={(e) => {
                          if (e.key === "Enter") updateCategory(cat.id);
                          if (e.key === "Escape") setEditingId(null);
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => updateCategory(cat.id)}
                        className="btn-icon text-success-fg hover:!bg-success-bg"
                        aria-label="Save"
                      >
                        <Check size={16} />
                      </button>
                      <button type="button" onClick={() => setEditingId(null)} className="btn-icon" aria-label="Cancel">
                        <X size={16} />
                      </button>
                    </div>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => setExpandedCatId(expanded ? null : cat.id)}
                        className="flex items-center gap-2 flex-1 text-left min-w-0 cursor-pointer"
                      >
                        <ChevronRight
                          size={16}
                          className={`text-ink-muted shrink-0 transition-transform duration-150 ${
                            expanded ? "rotate-90" : ""
                          }`}
                        />
                        <div className="min-w-0">
                          <h3 className="text-sm font-medium text-ink truncate">{cat.name}</h3>
                          <p className="text-xs text-ink-muted tabular-nums">
                            {cat._count.foodItems} items
                            {cat.subCategories.length > 0 && (
                              <span> · {cat.subCategories.length} sub-categories</span>
                            )}
                          </p>
                        </div>
                      </button>

                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => moveCategory(index, "up")}
                          className="btn-icon !p-1.5"
                          disabled={index === 0}
                          aria-label="Move up"
                        >
                          <ChevronUp size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveCategory(index, "down")}
                          className="btn-icon !p-1.5"
                          disabled={index === categories.length - 1}
                          aria-label="Move down"
                        >
                          <ChevronDown size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(cat.id);
                            setEditName(cat.name);
                          }}
                          className="btn-icon !p-1.5"
                          aria-label={`Edit ${cat.name}`}
                        >
                          <Edit3 size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteCategory(cat.id, cat.name)}
                          className="btn-icon !p-1.5 text-danger-fg hover:!bg-danger-bg"
                          aria-label={`Delete ${cat.name}`}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </>
                  )}
                </div>

                {expanded && (
                  <div className="border-t border-line bg-sidebar/70">
                    {cat.subCategories.length > 0 ? (
                      <div className="divide-y divide-line">
                        {cat.subCategories.map((sub, subIdx) => (
                          <div
                            key={sub.id}
                            className="flex items-center gap-2.5 px-5 py-2.5 pl-12 hover:bg-subtle/50 transition-colors"
                          >
                            <FolderOpen size={14} className="text-sage shrink-0" />
                            {editingSubId === sub.id ? (
                              <div className="flex-1 flex items-center gap-2">
                                <Input
                                  value={editSubName}
                                  onChange={(e) => setEditSubName(e.target.value)}
                                  className="flex-1 !py-1 text-sm"
                                  autoFocus
                                  onKeyDown={(e) => {
                                    if (e.key === "Enter") updateSubCategory(sub.id);
                                    if (e.key === "Escape") setEditingSubId(null);
                                  }}
                                />
                                <button
                                  type="button"
                                  onClick={() => updateSubCategory(sub.id)}
                                  className="btn-icon !p-1 text-success-fg hover:!bg-success-bg"
                                >
                                  <Check size={14} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingSubId(null)}
                                  className="btn-icon !p-1"
                                >
                                  <X size={14} />
                                </button>
                              </div>
                            ) : (
                              <>
                                <div className="flex-1 min-w-0">
                                  <span className="text-sm text-ink">{sub.name}</span>
                                  <span className="text-xs text-ink-muted ml-2 tabular-nums">
                                    ({sub._count.foodItems} items)
                                  </span>
                                </div>
                                <div className="flex items-center gap-0.5">
                                  <button
                                    type="button"
                                    onClick={() => moveSubCategory(cat.id, subIdx, "up")}
                                    className="btn-icon !p-1"
                                    disabled={subIdx === 0}
                                  >
                                    <ChevronUp size={12} />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => moveSubCategory(cat.id, subIdx, "down")}
                                    className="btn-icon !p-1"
                                    disabled={subIdx === cat.subCategories.length - 1}
                                  >
                                    <ChevronDown size={12} />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingSubId(sub.id);
                                      setEditSubName(sub.name);
                                    }}
                                    className="btn-icon !p-1"
                                  >
                                    <Edit3 size={12} />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => deleteSubCategory(sub.id, sub.name)}
                                    className="btn-icon !p-1 text-danger-fg hover:!bg-danger-bg"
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
                      <div className="px-5 py-3 pl-12 text-ink-muted text-xs">
                        No sub-categories yet.
                      </div>
                    )}

                    {showAddSub === cat.id ? (
                      <div className="px-5 py-2.5 pl-12 flex items-center gap-2 border-t border-line">
                        <Input
                          value={newSubName}
                          onChange={(e) => setNewSubName(e.target.value)}
                          className="flex-1 !py-1.5 text-sm"
                          placeholder="Sub-category name (e.g. ફ્રેશ જ્યુસ)"
                          autoFocus
                          onKeyDown={(e) => e.key === "Enter" && addSubCategory(cat.id)}
                        />
                        <Button variant="primary" size="sm" icon={<Check size={13} />} onClick={() => addSubCategory(cat.id)}>
                          Add
                        </Button>
                        <button
                          type="button"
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
                        type="button"
                        onClick={() => setShowAddSub(cat.id)}
                        className="w-full px-5 py-2.5 pl-12 text-left text-xs font-medium text-forest hover:bg-forest-soft/50 transition-colors flex items-center gap-1.5 border-t border-line cursor-pointer"
                      >
                        <Plus size={13} />
                        Add Sub-Category
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

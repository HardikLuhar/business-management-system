"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import {
  Plus,
  Search,
  Edit3,
  Trash2,
  Check,
  UtensilsCrossed,
  ToggleLeft,
  ToggleRight,
} from "lucide-react";
import { useToast } from "@/components/Toast";
import {
  PageHeader,
  DataTable,
  Modal,
  Button,
  FormField,
  Input,
  Select,
  Badge,
  useConfirm,
  type ColumnDef,
} from "@/components/ui";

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
  const confirm = useConfirm();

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
      setItems(Array.isArray(data) ? data : []);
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
        if (active) setCategories(Array.isArray(data) ? data : []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => fetchItems(), 200);
    return () => clearTimeout(timer);
  }, [search, filterCategory, fetchItems]);

  const selectedCategoryObj = categories.find((c) => c.id.toString() === formCategory);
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

  const openEditModal = useCallback((item: FoodItem) => {
    setEditItem(item);
    setFormGujarati(item.gujaratiName);
    setFormEnglish(item.englishName || "");
    setFormCategory(item.categoryId.toString());
    setFormSubCategory(item.subCategoryId?.toString() || "");
    setFormActive(item.isActive);
    setShowModal(true);
  }, []);

  const saveItem = async () => {
    if (!formGujarati.trim() || !formCategory) {
      showToast("Gujarati name and category are required", "error");
      return;
    }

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
        showToast("Food item updated");
      } else {
        await fetch("/api/food-items", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        showToast("Food item added");
      }
      setShowModal(false);
      fetchItems();
    } catch {
      showToast("Failed to save food item", "error");
    }
  };

  const deleteItem = useCallback(
    async (id: number, name: string) => {
      const ok = await confirm({
        title: "Delete food item",
        message: `Delete "${name}" from your menu catalog?`,
        confirmLabel: "Delete",
        tone: "danger",
      });
      if (!ok) return;
      try {
        await fetch(`/api/food-items/${id}`, { method: "DELETE" });
        showToast("Food item deleted");
        fetchItems();
      } catch {
        showToast("Failed to delete food item", "error");
      }
    },
    [confirm, showToast, fetchItems]
  );

  const toggleActive = useCallback(
    async (item: FoodItem) => {
      try {
        await fetch(`/api/food-items/${item.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...item, isActive: !item.isActive }),
        });
        fetchItems();
      } catch {
        showToast("Failed to update status", "error");
      }
    },
    [fetchItems, showToast]
  );

  const columns: ColumnDef<FoodItem>[] = useMemo(
    () => [
      {
        key: "gujaratiName",
        header: "Gujarati Name",
        sortValue: (i) => i.gujaratiName,
        render: (i) => <span className="font-medium text-ink">{i.gujaratiName}</span>,
      },
      {
        key: "englishName",
        header: "English Name",
        sortValue: (i) => i.englishName || "",
        render: (i) => <span className="text-ink-secondary">{i.englishName || "—"}</span>,
      },
      {
        key: "category",
        header: "Category",
        sortValue: (i) => i.category.name,
        render: (i) => <Badge variant="catering">{i.category.name}</Badge>,
      },
      {
        key: "subCategory",
        header: "Sub-Category",
        sortValue: (i) => i.subCategory?.name || "",
        render: (i) =>
          i.subCategory ? (
            <Badge variant="neutral">{i.subCategory.name}</Badge>
          ) : (
            <span className="text-ink-muted text-xs">—</span>
          ),
      },
      {
        key: "status",
        header: "Status",
        sortValue: (i) => (i.isActive ? 1 : 0),
        render: (i) => (
          <button
            type="button"
            onClick={() => toggleActive(i)}
            className="inline-flex items-center gap-1.5 cursor-pointer text-xs font-medium"
          >
            {i.isActive ? (
              <>
                <ToggleRight size={20} className="text-success-fg" />
                <span className="text-success-fg">Active</span>
              </>
            ) : (
              <>
                <ToggleLeft size={20} className="text-ink-muted" />
                <span className="text-ink-muted">Inactive</span>
              </>
            )}
          </button>
        ),
      },
      {
        key: "actions",
        header: "Actions",
        align: "right",
        render: (i) => (
          <div className="flex items-center gap-1 justify-end">
            <button type="button" onClick={() => openEditModal(i)} className="btn-icon" aria-label={`Edit ${i.gujaratiName}`}>
              <Edit3 size={14} />
            </button>
            <button
              type="button"
              onClick={() => deleteItem(i.id, i.gujaratiName)}
              className="btn-icon text-danger-fg hover:!bg-danger-bg"
              aria-label={`Delete ${i.gujaratiName}`}
            >
              <Trash2 size={14} />
            </button>
          </div>
        ),
      },
    ],
    [openEditModal, deleteItem, toggleActive]
  );

  return (
    <div className="p-5 sm:p-6 lg:p-8 max-w-6xl mx-auto space-y-5">
      <PageHeader
        title="Food Items"
        description={`Manage your menu catalog (${items.length} items)`}
        actions={
          <Button variant="primary" size="sm" icon={<Plus size={15} />} onClick={openAddModal}>
            Add Food Item
          </Button>
        }
      />

      <DataTable
        data={items}
        columns={columns}
        rowKey={(i) => i.id}
        loading={loading}
        emptyIcon={<UtensilsCrossed size={20} />}
        emptyTitle="No food items found"
        emptyDescription={
          search || filterCategory
            ? "Try adjusting your search or category filter."
            : "Add your first food item to start building menus."
        }
        toolbar={
          <div className="flex flex-wrap items-center gap-2.5 w-full">
            <div className="relative flex-1 min-w-[200px] sm:max-w-sm">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted pointer-events-none" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9 !py-1.5"
                placeholder="Search Gujarati or English name..."
              />
            </div>
            <Select
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
              className="!w-auto min-w-[180px] !py-1.5"
            >
              <option value="">All Categories</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </Select>
          </div>
        }
      />

      <Modal
        open={showModal}
        onClose={() => setShowModal(false)}
        title={editItem ? "Edit Food Item" : "Add Food Item"}
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setShowModal(false)}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" icon={<Check size={14} />} onClick={saveItem}>
              {editItem ? "Update" : "Add Item"}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <FormField label="Gujarati Name" htmlFor="food-gu" required>
            <Input
              id="food-gu"
              value={formGujarati}
              onChange={(e) => setFormGujarati(e.target.value)}
              placeholder="e.g. પનીર ટિકા"
              autoFocus
            />
          </FormField>
          <FormField label="English Name" htmlFor="food-en" hint="Optional helper name for searching">
            <Input
              id="food-en"
              value={formEnglish}
              onChange={(e) => setFormEnglish(e.target.value)}
              placeholder="e.g. Paneer Tikka"
            />
          </FormField>
          <FormField label="Category" htmlFor="food-cat" required>
            <Select
              id="food-cat"
              value={formCategory}
              onChange={(e) => {
                setFormCategory(e.target.value);
                setFormSubCategory("");
              }}
            >
              <option value="">Select Category</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </Select>
          </FormField>
          {availableSubCategories.length > 0 && (
            <FormField label="Sub-Category" htmlFor="food-sub">
              <Select
                id="food-sub"
                value={formSubCategory}
                onChange={(e) => setFormSubCategory(e.target.value)}
              >
                <option value="">No Sub-Category</option>
                {availableSubCategories.map((sub) => (
                  <option key={sub.id} value={sub.id}>
                    {sub.name}
                  </option>
                ))}
              </Select>
            </FormField>
          )}
          <div className="flex items-center justify-between pt-1">
            <span className="text-sm font-medium text-ink-secondary">Active in menu</span>
            <button
              type="button"
              onClick={() => setFormActive(!formActive)}
              className="inline-flex items-center gap-1.5 cursor-pointer text-xs font-medium"
            >
              {formActive ? (
                <>
                  <ToggleRight size={26} className="text-success-fg" />
                  <span className="text-success-fg">Active</span>
                </>
              ) : (
                <>
                  <ToggleLeft size={26} className="text-ink-muted" />
                  <span className="text-ink-muted">Inactive</span>
                </>
              )}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

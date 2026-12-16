import { Plus, Search, Edit, Trash2, Package, X, Check, ArrowUpDown } from "lucide-react";
import { useState, useEffect, FormEvent } from "react";
import { supabase } from "@/lib/supabase";
import { useLanguage } from "@/lib/i18n";
import { useViewer } from "@/lib/role";
import PageShell from "@/components/PageShell";
import { Panel, SectionHeading, Tag, EmptyState } from "@/components/site/primitives";
import { cn } from "@/lib/utils";

type Product = { id: string; name: string; category: string; price: number; unit: string; stock: number; is_active: boolean; image_url: string | null };
const categories = ["Cement & Aggregates", "Steel & TMT Bars", "Sand & Gravel", "Bricks & Blocks", "Paint & Coatings", "Plumbing & Sanitary"];
const previewProducts: Product[] = [
  { id: "p1", name: "UltraTech PPC Cement 50 kg", category: "Cement & Aggregates", price: 395, unit: "bag", stock: 180, is_active: true, image_url: null },
  { id: "p2", name: "TMT Steel Bar Fe500 · 12 mm", category: "Steel & TMT Bars", price: 68, unit: "kg", stock: 1250, is_active: true, image_url: null },
  { id: "p3", name: "Washed M-Sand", category: "Sand & Gravel", price: 5200, unit: "unit", stock: 14, is_active: true, image_url: null },
  { id: "p4", name: "Red Clay Bricks · Chamber", category: "Bricks & Blocks", price: 11, unit: "piece", stock: 4800, is_active: true, image_url: null },
  { id: "p5", name: "Asian Paints Apex Exterior · 20 L", category: "Paint & Coatings", price: 4850, unit: "bucket", stock: 8, is_active: false, image_url: null },
  { id: "p6", name: "PVC Pipe 110 mm · 3 m", category: "Plumbing & Sanitary", price: 640, unit: "length", stock: 42, is_active: true, image_url: null },
];

export default function SupplierCatalogue() {
  const { t } = useLanguage();
  const { isPreview } = useViewer();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [session, setSession] = useState<any>(null);
  const [editingProduct, setEditingProduct] = useState<Product | "new" | null>(null);
  const [form, setForm] = useState<Omit<Product, "id" | "image_url">>({ name: "", category: categories[0], price: 0, unit: "bag", stock: 0, is_active: true });

  useEffect(() => {
    if (!supabase) return;
    void supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: l } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => l.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (isPreview && !session?.user) { setProducts(previewProducts); setLoading(false); return; }
    if (!session?.user) { setLoading(false); return; }
    setLoading(true);
    void fetch("/api/supplier/products", { headers: { Authorization: `Bearer ${session.access_token}` }, cache: "no-store" })
      .then(async (r) => (r.ok ? r.json() : []))
      .then((items) => setProducts(Array.isArray(items) && items.length ? items : isPreview ? previewProducts : []))
      .catch(() => setProducts(isPreview ? previewProducts : []))
      .finally(() => setLoading(false));
  }, [session, isPreview]);

  const filtered = products.filter((p) => (categoryFilter === "all" || p.category === categoryFilter) && (!search || `${p.name} ${p.category}`.toLowerCase().includes(search.toLowerCase())));
  const activeCount = products.filter((p) => p.is_active).length;
  const lowStock = products.filter((p) => p.stock < 15).length;

  const openEditor = (product?: Product) => {
    if (product) {
      setEditingProduct(product);
      setForm({ name: product.name, category: product.category, price: product.price, unit: product.unit, stock: product.stock, is_active: product.is_active });
    } else {
      setEditingProduct("new");
      setForm({ name: "", category: categories[0], price: 0, unit: "bag", stock: 0, is_active: true });
    }
  };

  const saveProduct = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || form.price <= 0) return;
    if (!session?.access_token) return;
    const headers = {
      "Content-Type": "application/json",
      Authorization: `Bearer ${session.access_token}`,
    };
    const payload = { name: form.name.trim(), unit: form.unit, price: form.price };
    try {
      if (editingProduct === "new") {
        const res = await fetch("/api/supplier/products", {
          method: "POST",
          headers,
          body: JSON.stringify(payload),
        });
        if (!res.ok) throw new Error("create failed");
        const created = await res.json();
        setProducts((prev) => [
          { ...created, category: form.category, stock: form.stock, is_active: form.is_active },
          ...prev,
        ]);
      } else if (editingProduct) {
        const res = await fetch(`/api/supplier/products/${editingProduct.id}`, {
          method: "PATCH",
          headers,
          body: JSON.stringify(payload),
        });
        if (!res.ok) throw new Error("update failed");
        setProducts((prev) => prev.map((p) => (p.id === editingProduct.id ? { ...p, ...form } : p)));
      }
      setEditingProduct(null);
    } catch {
      alert("Couldn't save that product. Please try again.");
    }
  };

  const deleteProduct = async (id: string) => {
    if (!confirm("Remove this product from your catalogue?")) return;
    if (!session?.access_token) return;
    const res = await fetch(`/api/supplier/products/${id}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${session.access_token}` },
    });
    if (res.ok) setProducts((prev) => prev.filter((p) => p.id !== id));
  };
  const toggleActive = (id: string) => setProducts((prev) => prev.map((p) => p.id === id ? { ...p, is_active: !p.is_active } : p));

  return (
    <PageShell hideBack containerWidth="xl" contentPadding="px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      <SectionHeading index="01" eyebrow="Inventory & pricing" title="Material catalogue" description="Manage what customers see, your indicative prices and current stock position." aside={<button onClick={() => openEditor()} className="btn-oxide"><Plus size={16} />Add product</button>} />

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <Panel className="flex items-center justify-between py-4"><div><p className="eyebrow">Listed products</p><p className="mt-2 font-display text-3xl">{products.length}</p></div><Package size={22} className="text-[#C94A25]" /></Panel>
        <Panel className="flex items-center justify-between py-4"><div><p className="eyebrow">Active listings</p><p className="mt-2 font-display text-3xl">{activeCount}</p></div><span className="h-3 w-3 rounded-full bg-[#485A43]" /></Panel>
        <Panel className="flex items-center justify-between py-4"><div><p className="eyebrow">Low stock alerts</p><p className="mt-2 font-display text-3xl">{lowStock}</p></div><span className="h-3 w-3 rounded-full bg-[#A9844F]" /></Panel>
      </div>

      <Panel padded={false} className="mt-6 overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-[#D9D0C3] p-4 dark:border-white/10 sm:flex-row sm:items-center sm:p-5">
          <div className="relative flex-1"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#9E958F]" /><input type="search" placeholder="Search by product or category..." value={search} onChange={(e) => setSearch(e.target.value)} className="site-input pl-10" /></div>
          <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="site-input sm:w-64"><option value="all">All material categories</option>{categories.map((category) => <option key={category}>{category}</option>)}</select>
        </div>

        {loading ? <div className="space-y-3 p-5">{[1, 2, 3, 4].map((i) => <div key={i} className="h-16 animate-pulse rounded-xl bg-[#EAE4D8] dark:bg-white/10" />)}</div> : filtered.length === 0 ? <div className="p-6"><EmptyState icon={<Package size={24} />} title="No products found" description={products.length ? "Try a different search or material category." : "Add your first material to start receiving quote requests."} action={<button onClick={() => openEditor()} className="btn-oxide"><Plus size={15} />Add product</button>} /></div> : <>
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-left">
              <thead><tr className="border-b border-[#D9D0C3] bg-[#F2EEE5] font-data text-[9px] uppercase tracking-[0.15em] text-[#7A7265] dark:border-white/10 dark:bg-[#11100D]"><th className="px-6 py-3 font-medium">Product</th><th className="px-4 py-3 font-medium">Category</th><th className="px-4 py-3 font-medium"><span className="inline-flex items-center gap-1">Indicative price<ArrowUpDown size={11} /></span></th><th className="px-4 py-3 font-medium">Stock</th><th className="px-4 py-3 font-medium">Status</th><th className="px-6 py-3 text-right font-medium">Actions</th></tr></thead>
              <tbody className="divide-y divide-[#D9D0C3] dark:divide-white/10">{filtered.map((product) => <tr key={product.id} className="group transition hover:bg-[#F8F5EE] dark:hover:bg-[#22201C]"><td className="px-6 py-4"><div className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#F2DED4] text-[#C94A25] dark:bg-[#3A241C]"><Package size={17} /></span><span className="text-sm font-semibold">{product.name}</span></div></td><td className="px-4 py-4 text-xs text-[#5E574C] dark:text-[#A79E91]">{product.category}</td><td className="px-4 py-4 font-data text-xs font-semibold">₹{product.price.toLocaleString("en-IN")}<span className="font-normal text-[#7A7265]"> / {product.unit}</span></td><td className="px-4 py-4"><span className={cn("font-data text-xs", product.stock < 15 ? "text-[#A9844F]" : "")}>{product.stock.toLocaleString("en-IN")} <span className="text-[#7A7265]">{product.unit}s</span></span></td><td className="px-4 py-4"><Tag tone={product.is_active ? "olive" : "default"}>{product.is_active ? "Active" : "Hidden"}</Tag></td><td className="px-6 py-4"><div className="flex justify-end gap-1"><button onClick={() => toggleActive(product.id)} className="rounded-lg px-2.5 py-1.5 text-[11px] font-semibold text-[#5E574C] hover:bg-[#EAE4D8] dark:text-[#A79E91] dark:hover:bg-white/10">{product.is_active ? "Hide" : "Show"}</button><button onClick={() => openEditor(product)} className="rounded-lg p-2 text-[#5E574C] hover:bg-[#EAE4D8] hover:text-[#C94A25] dark:text-[#A79E91] dark:hover:bg-white/10" aria-label={`Edit ${product.name}`}><Edit size={14} /></button><button onClick={() => deleteProduct(product.id)} className="rounded-lg p-2 text-[#9E958F] hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/30" aria-label={`Delete ${product.name}`}><Trash2 size={14} /></button></div></td></tr>)}</tbody>
            </table>
          </div>
          <div className="divide-y divide-[#D9D0C3] dark:divide-white/10 md:hidden">{filtered.map((product) => <div key={product.id} className="p-5"><div className="flex items-start justify-between gap-3"><div><h3 className="text-sm font-bold">{product.name}</h3><p className="mt-1 text-xs text-[#5E574C]">{product.category}</p></div><Tag tone={product.is_active ? "olive" : "default"}>{product.is_active ? "Active" : "Hidden"}</Tag></div><div className="mt-3 flex items-center justify-between"><span className="font-data text-sm">₹{product.price} / {product.unit}</span><span className="text-xs text-[#7A7265]">{product.stock} in stock</span></div><div className="mt-3 flex gap-2"><button onClick={() => openEditor(product)} className="btn-ghost flex-1">Edit</button><button onClick={() => toggleActive(product.id)} className="btn-ghost flex-1">{product.is_active ? "Hide" : "Show"}</button></div></div>)}</div>
        </>}
        <div className="border-t border-[#D9D0C3] bg-[#F8F5EE] px-5 py-3 text-[11px] text-[#7A7265] dark:border-white/10 dark:bg-[#11100D]">Showing {filtered.length} of {products.length} products · Indicative prices are confirmed directly with each customer.</div>
      </Panel>

      {editingProduct && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-sm"><div className="w-full max-w-lg rounded-2xl border border-[#D9D0C3] bg-[#FBF8F1] shadow-2xl dark:border-white/10 dark:bg-[#181714]"><div className="flex items-center justify-between border-b border-[#D9D0C3] p-5 dark:border-white/10"><div><p className="eyebrow text-[#C94A25]">Catalogue editor</p><h2 className="mt-1 font-display text-3xl">{editingProduct === "new" ? "Add a material" : "Edit product"}</h2></div><button onClick={() => setEditingProduct(null)} className="rounded-full border border-[#D9D0C3] p-2 dark:border-white/10"><X size={16} /></button></div><form onSubmit={saveProduct} className="space-y-4 p-5"><label className="block"><span className="mb-1.5 block text-xs font-bold">Product name</span><input autoFocus required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="site-input" placeholder="e.g. UltraTech Cement 50 kg" /></label><label className="block"><span className="mb-1.5 block text-xs font-bold">Material category</span><select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="site-input">{categories.map((category) => <option key={category}>{category}</option>)}</select></label><div className="grid grid-cols-2 gap-4"><label><span className="mb-1.5 block text-xs font-bold">Price (₹)</span><input required min="1" type="number" value={form.price || ""} onChange={(e) => setForm({ ...form, price: Number(e.target.value) })} className="site-input" /></label><label><span className="mb-1.5 block text-xs font-bold">Unit</span><input required value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} className="site-input" placeholder="bag, kg, unit" /></label></div><label className="block"><span className="mb-1.5 block text-xs font-bold">Available stock</span><input required min="0" type="number" value={form.stock} onChange={(e) => setForm({ ...form, stock: Number(e.target.value) })} className="site-input" /></label><label className="flex items-center gap-2 text-xs font-semibold"><input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} className="h-4 w-4 accent-[#C94A25]" />Visible to customers</label><div className="flex gap-3 border-t border-[#D9D0C3] pt-4 dark:border-white/10"><button type="button" onClick={() => setEditingProduct(null)} className="btn-ghost flex-1">Cancel</button><button type="submit" className="btn-oxide flex-1"><Check size={15} />{editingProduct === "new" ? "Add product" : "Save changes"}</button></div></form></div></div>}
    </PageShell>
  );
}

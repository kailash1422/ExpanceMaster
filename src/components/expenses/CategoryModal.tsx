import React, { useState } from 'react';
import { X, Plus, Trash2, Edit2, Check, Tag } from 'lucide-react';
import { useFinancial } from '../../context/FinancialContext';
import { CategoryIcon } from '../common/CategoryIcon';

interface CategoryModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const CategoryModal: React.FC<CategoryModalProps> = ({ isOpen, onClose }) => {
  const { categories, addCategory, deleteCategory, updateCategory } = useFinancial();

  const [newCatName, setNewCatName] = useState('');
  const [newSubcatInput, setNewSubcatInput] = useState('');
  const [newSubcats, setNewSubcats] = useState<string[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');

  if (!isOpen) return null;

  const handleAddSubcat = () => {
    const trimmed = newSubcatInput.trim();
    if (trimmed && !newSubcats.includes(trimmed)) {
      setNewSubcats([...newSubcats, trimmed]);
      setNewSubcatInput('');
    }
  };

  const handleCreateCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;

    addCategory({
      name: newCatName.trim(),
      icon: 'Tag',
      color: '#2563EB',
      subcategories: newSubcats,
    });

    setNewCatName('');
    setNewSubcats([]);
  };

  const startEdit = (id: string, name: string) => {
    setEditingId(id);
    setEditName(name);
  };

  const saveEdit = (id: string) => {
    if (editName.trim()) {
      updateCategory(id, { name: editName.trim() });
    }
    setEditingId(null);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white rounded-xl shadow-2xl border border-slate-200 max-w-xl w-full my-8 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between p-4 px-6 border-b border-slate-100 bg-slate-50">
          <div>
            <h3 className="text-base font-bold text-slate-800">Manage Expense Categories</h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Customize categories and subcategories for your spending records
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6 max-h-[75vh] overflow-y-auto">
          {/* Create new category */}
          <form onSubmit={handleCreateCategory} className="p-4 bg-slate-50 rounded-xl border border-slate-200/80 space-y-3">
            <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
              Create New Category
            </h4>
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Category Name (e.g. Pet Care, Gadgets)"
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                className="flex-1 text-xs sm:text-sm px-3 py-2 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
              <button
                type="submit"
                className="flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Add
              </button>
            </div>

            {/* Add subcategories */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-semibold text-slate-500">
                Add Subcategories (Optional)
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="e.g. Vet Consultation, Dog Food"
                  value={newSubcatInput}
                  onChange={(e) => setNewSubcatInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddSubcat();
                    }
                  }}
                  className="flex-1 text-xs px-3 py-1.5 bg-white border border-slate-300 rounded-lg focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleAddSubcat}
                  className="px-3 py-1.5 bg-slate-200 hover:bg-slate-300 text-xs font-medium text-slate-700 rounded-lg cursor-pointer"
                >
                  + Add Sub
                </button>
              </div>

              {newSubcats.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {newSubcats.map((s, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center gap-1 text-[11px] bg-white border border-slate-200 px-2 py-0.5 rounded-md text-slate-700 font-medium"
                    >
                      {s}
                      <button
                        type="button"
                        onClick={() => setNewSubcats(newSubcats.filter((item) => item !== s))}
                        className="text-slate-400 hover:text-red-500"
                      >
                        &times;
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </form>

          {/* Existing Categories List */}
          <div className="space-y-2">
            <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
              All Categories ({categories.length})
            </h4>

            <div className="divide-y divide-slate-100 max-h-64 overflow-y-auto pr-1">
              {categories.map((cat) => (
                <div
                  key={cat.id}
                  className="py-2.5 flex items-center justify-between hover:bg-slate-50 px-2 rounded-lg transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div
                      className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                      style={{ backgroundColor: `${cat.color}15`, color: cat.color }}
                    >
                      <CategoryIcon name={cat.name} className="w-4 h-4" />
                    </div>

                    {editingId === cat.id ? (
                      <div className="flex items-center gap-2 flex-1">
                        <input
                          type="text"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          className="text-xs px-2 py-1 border border-blue-500 rounded-md focus:outline-none"
                        />
                        <button
                          onClick={() => saveEdit(cat.id)}
                          className="p-1 text-emerald-600 hover:text-emerald-700 cursor-pointer"
                        >
                          <Check className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-800 truncate">{cat.name}</p>
                        <p className="text-[10px] text-slate-400 truncate">
                          {cat.subcategories && cat.subcategories.length > 0
                            ? cat.subcategories.join(', ')
                            : 'No subcategories'}
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0 pl-2">
                    <button
                      onClick={() => startEdit(cat.id, cat.name)}
                      className="p-1 text-slate-400 hover:text-blue-600 rounded cursor-pointer"
                      title="Edit"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => {
                        if (confirm(`Delete category "${cat.name}"?`)) {
                          deleteCategory(cat.id);
                        }
                      }}
                      className="p-1 text-slate-400 hover:text-red-600 rounded cursor-pointer"
                      title="Delete"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="p-4 border-t border-slate-100 bg-slate-50 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold bg-white border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};

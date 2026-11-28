import React, { useState } from 'react';
import { X, Calendar, MapPin, Users, Sparkles } from 'lucide-react';
import { ACTIVITY_CATEGORIES, INTENT_META } from '../constants';
import { apiRequest } from '../api';

export default function CreateHangoutModal({ onClose, onCreated, showToast }) {
  const tomorrow = new Date(Date.now() + 86400000).toISOString().split('T')[0];

  const [step, setStep] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    title: '',
    category: 'Coffee',
    description: '',
    date: tomorrow,
    time: '18:00',
    location: 'Lower Manhattan, NY',
    venue: '',
    groupSize: 4,
    budgetType: 'split',
    budgetAmount: 15,
    intent: 'group',
    requiresApproval: false
  });

  const update = (key, val) => setForm((prev) => ({ ...prev, [key]: val }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiRequest('/hangouts', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          groupSize: Number(form.groupSize),
          budgetAmount: Number(form.budgetAmount)
        })
      });
      showToast('Hangout published!');
      onCreated();
      onClose();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const categories = ACTIVITY_CATEGORIES.filter((c) => c !== 'All');

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center">
      <div className="bg-slate-950 border border-slate-800 w-full max-w-md rounded-t-3xl sm:rounded-3xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-4 py-3.5 border-b border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-extrabold text-white">Create a Hangout</h2>
            <p className="text-[11px] text-slate-400">Step {step} of 3</p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-full bg-slate-900 text-slate-400 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Progress Bar */}
        <div className="h-1 bg-slate-900 w-full">
          <div
            className="h-full bg-gradient-to-r from-violet-500 to-pink-500 transition-all duration-300"
            style={{ width: `${(step / 3) * 100}%` }}
          />
        </div>

        <form onSubmit={handleSubmit} className="p-4 space-y-4 overflow-y-auto flex-1">
          {step === 1 && (
            <>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Activity Category
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {categories.map((cat) => (
                    <button
                      type="button"
                      key={cat}
                      onClick={() => update('category', cat)}
                      className={`text-xs px-3 py-1.5 rounded-full border transition-colors ${
                        form.category === cat
                          ? 'bg-violet-600 border-violet-500 text-white font-semibold'
                          : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Hangout Title *
                </label>
                <input
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => update('title', e.target.value)}
                  placeholder="e.g., Iced Latte & Board Games in SoHo"
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:ring-2 focus:ring-violet-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  What&apos;s the vibe?
                </label>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) => update('description', e.target.value)}
                  placeholder="Share what you're planning and who should join..."
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:ring-2 focus:ring-violet-500"
                />
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    <Calendar className="w-3.5 h-3.5 inline mr-1 text-violet-400" /> Date *
                  </label>
                  <input
                    type="date"
                    required
                    min={new Date().toISOString().split('T')[0]}
                    value={form.date}
                    onChange={(e) => update('date', e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Time *
                  </label>
                  <input
                    type="time"
                    required
                    value={form.time}
                    onChange={(e) => update('time', e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  <MapPin className="w-3.5 h-3.5 inline mr-1 text-emerald-400" /> Neighborhood / Area *
                </label>
                <input
                  type="text"
                  required
                  value={form.location}
                  onChange={(e) => update('location', e.target.value)}
                  placeholder="e.g., Williamsburg, Brooklyn"
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2.5 text-xs text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Public Meetup Spot (Optional)
                </label>
                <input
                  type="text"
                  value={form.venue}
                  onChange={(e) => update('venue', e.target.value)}
                  placeholder="e.g., Washington Square Park Arch"
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2.5 text-xs text-white"
                />
                <p className="text-[10px] text-slate-400 mt-1">
                  For safety, avoid sharing exact private home addresses.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  <Users className="w-3.5 h-3.5 inline mr-1 text-pink-400" /> Group Capacity (including you): {form.groupSize}
                </label>
                <input
                  type="range"
                  min={2}
                  max={20}
                  value={form.groupSize}
                  onChange={(e) => {
                    const size = Number(e.target.value);
                    update('groupSize', size);
                    if (size === 2 && form.intent === 'group') update('intent', 'friend');
                    if (size > 2 && form.intent === 'friend') update('intent', 'group');
                  }}
                  className="w-full accent-violet-500"
                />
                <div className="flex justify-between text-[10px] text-slate-500">
                  <span>1-on-1 (2)</span>
                  <span>Small Group (5)</span>
                  <span>Party (20)</span>
                </div>
              </div>
            </>
          )}

          {step === 3 && (
            <>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  <Sparkles className="w-3.5 h-3.5 inline mr-1 text-pink-400" /> Hangout Intent
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {Object.entries(INTENT_META).map(([key, meta]) => (
                    <button
                      type="button"
                      key={key}
                      onClick={() => update('intent', key)}
                      className={`text-left p-2.5 rounded-xl border text-xs transition-colors ${
                        form.intent === key
                          ? 'bg-violet-600/20 border-violet-500 text-white font-semibold'
                          : 'bg-slate-900 border-slate-800 text-slate-300'
                      }`}
                    >
                      {meta.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Budget Style
                  </label>
                  <select
                    value={form.budgetType}
                    onChange={(e) => update('budgetType', e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
                  >
                    <option value="free">Free</option>
                    <option value="split">Split Bill</option>
                    <option value="host_pays">Host Treats</option>
                    <option value="negotiable">Flexible</option>
                  </select>
                </div>
                {form.budgetType === 'split' && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                      Est. Cost ($)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={500}
                      value={form.budgetAmount}
                      onChange={(e) => update('budgetAmount', e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
                    />
                  </div>
                )}
              </div>

              <label className="flex items-center justify-between bg-slate-900 border border-slate-800 rounded-xl p-3 cursor-pointer">
                <div>
                  <p className="text-xs font-semibold text-white">Require Host Approval</p>
                  <p className="text-[11px] text-slate-400">Review profiles before people join</p>
                </div>
                <input
                  type="checkbox"
                  checked={form.requiresApproval}
                  onChange={(e) => update('requiresApproval', e.target.checked)}
                  className="w-4 h-4 accent-violet-500"
                />
              </label>
            </>
          )}
        </form>

        {/* Footer */}
        <div className="p-4 border-t border-slate-800 flex gap-2">
          {step > 1 && (
            <button
              type="button"
              onClick={() => setStep(step - 1)}
              className="px-4 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-xs font-semibold text-slate-200"
            >
              Back
            </button>
          )}
          {step < 3 ? (
            <button
              type="button"
              onClick={() => {
                if (step === 1 && form.title.trim().length < 3) {
                  showToast('Please enter a title (at least 3 characters)', 'error');
                  return;
                }
                setStep(step + 1);
              }}
              className="flex-1 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold"
            >
              Continue
            </button>
          ) : (
            <button
              type="button"
              disabled={submitting}
              onClick={handleSubmit}
              className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-pink-600 hover:from-violet-500 hover:to-pink-500 text-white text-xs font-bold disabled:opacity-50"
            >
              {submitting ? 'Publishing...' : 'Publish Hangout'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

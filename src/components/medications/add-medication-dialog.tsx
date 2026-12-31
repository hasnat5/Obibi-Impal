'use client';

import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import { AlertCircle } from 'lucide-react';
import type { CreateMedicationInput } from '@/lib/types/database.types';

interface AddMedicationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
}

const MEDICATION_COLORS = [
  { value: '#FF6B6B', label: 'Merah' },
  { value: '#4ECDC4', label: 'Biru' },
  { value: '#95E1D3', label: 'Hijau' },
  { value: '#FFE66D', label: 'Kuning' },
  { value: '#C4B5FD', label: 'Ungu' },
  { value: '#FCA5A5', label: 'Pink' },
];

const DOSAGE_UNITS = [
  { value: 'tablet', label: 'Tablet' },
  { value: 'kapsul', label: 'Kapsul' },
  { value: 'ml', label: 'ml (mililiter)' },
  { value: 'sendok_makan', label: 'Sendok Makan' },
  { value: 'sendok_teh', label: 'Sendok Teh' },
  { value: 'tetes', label: 'Tetes' },
];

export function AddMedicationDialog({ open, onOpenChange, onSuccess }: AddMedicationDialogProps) {
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState<CreateMedicationInput>({
    name: '',
    description: '',
    dosage: '',
    dosage_unit: 'tablet',
    stock_quantity: 0,
    stock_alert_threshold: 5,
    instructions: '',
    side_effects: '',
    color: '#FF6B6B',
  });

  const [kesalahan, setKesalahan] = useState<string[]>([]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setKesalahan([]);

    try {
      const response = await fetch('/api/medications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      const result = await response.json();

      if (response.status === 400 && Array.isArray(result.kesalahan) && result.kesalahan.length > 0) {
        setKesalahan(result.kesalahan.map((k: { pesan: string }) => k.pesan));
        return;
      }
      if (result.error) {
        throw new Error(result.error);
      }

      // Reset form
      setFormData({
        name: '',
        description: '',
        dosage: '',
        dosage_unit: 'tablet',
        stock_quantity: 0,
        stock_alert_threshold: 5,
        instructions: '',
        side_effects: '',
        color: '#FF6B6B',
      });

      onOpenChange(false);
      onSuccess?.();
      toast.success('Obat berhasil ditambahkan');
    } catch (error: any) {
      console.error('Failed to create medication:', error);
      toast.error('Gagal menambahkan obat: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Tambah Obat Baru</DialogTitle>
          <DialogDescription>
            Masukkan informasi obat yang akan ditambahkan ke daftar Anda.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {kesalahan.length > 0 && (
            <div role="alert" className="flex gap-2 rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive">
              <AlertCircle className="mt-0.5 size-4 shrink-0" />
              <ul className="list-disc pl-4">
                {kesalahan.map((pesan) => <li key={pesan}>{pesan}</li>)}
              </ul>
            </div>
          )}

          {/* Nama Obat */}
          <div className="space-y-2">
            <Label htmlFor="name">Nama Obat *</Label>
            <Input
              id="name"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              placeholder="Contoh: Paracetamol"
              required
            />
          </div>

          {/* Deskripsi */}
          <div className="space-y-2">
            <Label htmlFor="description">Deskripsi</Label>
            <Textarea
              id="description"
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder="Deskripsi obat (opsional)"
              rows={2}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            {/* Dosage */}
            <div className="space-y-2">
              <Label htmlFor="dosage">Dosis</Label>
              <Input
                id="dosage"
                value={formData.dosage}
                onChange={(e) => setFormData({ ...formData, dosage: e.target.value })}
                placeholder="Contoh: 500"
              />
            </div>

            {/* Dosage Unit */}
            <div className="space-y-2">
              <Label htmlFor="dosage_unit">Satuan</Label>
              <Select
                value={formData.dosage_unit}
                onValueChange={(value) => setFormData({ ...formData, dosage_unit: value })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {DOSAGE_UNITS.map((unit) => (
                    <SelectItem key={unit.value} value={unit.value}>
                      {unit.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            {/* Stock Quantity */}
            <div className="space-y-2">
              <Label htmlFor="stock_quantity">Jumlah Stok</Label>
              <Input
                id="stock_quantity"
                type="number"
                min="0"
                value={formData.stock_quantity}
                onChange={(e) => setFormData({ ...formData, stock_quantity: parseInt(e.target.value) || 0 })}
              />
            </div>

            {/* Stock Alert Threshold */}
            <div className="space-y-2">
              <Label htmlFor="stock_alert_threshold">Alert Stok Rendah</Label>
              <Input
                id="stock_alert_threshold"
                type="number"
                min="0"
                value={formData.stock_alert_threshold}
                onChange={(e) => setFormData({ ...formData, stock_alert_threshold: parseInt(e.target.value) || 5 })}
              />
            </div>
          </div>

          {/* Instructions */}
          <div className="space-y-2">
            <Label htmlFor="instructions">Instruksi Penggunaan</Label>
            <Textarea
              id="instructions"
              value={formData.instructions}
              onChange={(e) => setFormData({ ...formData, instructions: e.target.value })}
              placeholder="Contoh: Diminum sesudah makan"
              rows={2}
            />
          </div>

          {/* Side Effects */}
          <div className="space-y-2">
            <Label htmlFor="side_effects">Efek Samping</Label>
            <Textarea
              id="side_effects"
              value={formData.side_effects}
              onChange={(e) => setFormData({ ...formData, side_effects: e.target.value })}
              placeholder="Contoh: Kantuk, mual"
              rows={2}
            />
          </div>

          {/* Color */}
          <div className="space-y-2">
            <Label>Warna Identifikasi</Label>
            <div className="flex gap-2">
              {MEDICATION_COLORS.map((color) => (
                <button
                  key={color.value}
                  type="button"
                  onClick={() => setFormData({ ...formData, color: color.value })}
                  className={`w-10 h-10 rounded-full border-2 ${
                    formData.color === color.value ? 'border-black' : 'border-gray-300'
                  }`}
                  style={{ backgroundColor: color.value }}
                  title={color.label}
                />
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={loading}
            >
              Batal
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? 'Menyimpan...' : 'Simpan'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

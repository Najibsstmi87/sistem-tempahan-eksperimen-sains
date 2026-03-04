import React, { createContext, useContext, useState, useEffect } from 'react';
import { Booking, Experiment, InventoryItem } from '../types';
import { mockExperiments, mockInventory } from '../lib/mockData';

interface DataContextType {
  experiments: Experiment[];
  inventory: InventoryItem[];
  bookings: Booking[];
  addBooking: (booking: Omit<Booking, 'id' | 'created_at' | 'status'>) => void;
  updateBookingStatus: (id: string, status: 'Approved' | 'Rejected', catatan_makmal?: string) => void;
}

const DataContext = createContext<DataContextType | undefined>(undefined);

export function DataProvider({ children }: { children: React.ReactNode }) {
  const [experiments] = useState<Experiment[]>(mockExperiments);
  const [inventory, setInventory] = useState<InventoryItem[]>(mockInventory);
  const [bookings, setBookings] = useState<Booking[]>([]);

  useEffect(() => {
    const storedBookings = localStorage.getItem('smartlab_bookings');
    if (storedBookings) {
      setBookings(JSON.parse(storedBookings));
    }
    const storedInventory = localStorage.getItem('smartlab_inventory');
    if (storedInventory) {
      setInventory(JSON.parse(storedInventory));
    }
  }, []);

  const saveBookings = (newBookings: Booking[]) => {
    setBookings(newBookings);
    localStorage.setItem('smartlab_bookings', JSON.stringify(newBookings));
  };

  const saveInventory = (newInventory: InventoryItem[]) => {
    setInventory(newInventory);
    localStorage.setItem('smartlab_inventory', JSON.stringify(newInventory));
  };

  const addBooking = (bookingData: Omit<Booking, 'id' | 'created_at' | 'status'>) => {
    const newBooking: Booking = {
      ...bookingData,
      id: `b${Date.now()}`,
      status: 'Pending',
      created_at: new Date().toISOString(),
    };
    saveBookings([...bookings, newBooking]);
    
    // Mock notification
    alert(`Notifikasi: Tempahan baru oleh ${newBooking.guru_name} telah dihantar kepada Pembantu Makmal dan Ketua Panitia.`);
  };

  const updateBookingStatus = async (id: string, status: 'Approved' | 'Rejected', catatan_makmal?: string) => {
    const updatedBookings = bookings.map(b => b.id === id ? { ...b, status, catatan_makmal } : b);
    saveBookings(updatedBookings);

    const booking = bookings.find(b => b.id === id);
    if (booking) {
      if (status === 'Approved') {
        // Auto deduct inventory
        let currentInventory = [...inventory];
        
        booking.senarai_bahan.forEach(bahan => {
          const itemIndex = currentInventory.findIndex(i => i.nama_item === bahan.nama);
          if (itemIndex >= 0) {
            currentInventory[itemIndex].kuantiti_stok -= bahan.kuantiti;
          }
        });
        
        booking.senarai_radas.forEach(radas => {
          const itemIndex = currentInventory.findIndex(i => i.nama_item === radas.nama);
          if (itemIndex >= 0) {
            currentInventory[itemIndex].kuantiti_stok -= radas.kuantiti;
          }
        });
        
        saveInventory(currentInventory);
      }

      // Send Email Notification
      try {
        const emailHtml = `
          <h2>Status Tempahan Makmal: ${status === 'Approved' ? 'Diluluskan' : 'Ditolak'}</h2>
          <p>Hai Cikgu ${booking.guru_name},</p>
          <p>Tempahan anda untuk eksperimen <strong>${booking.eksperimen_tajuk}</strong> pada <strong>${booking.tarikh}</strong> jam <strong>${booking.masa}</strong> telah <strong>${status === 'Approved' ? 'diluluskan' : 'ditolak'}</strong> oleh Pembantu Makmal.</p>
          <p>Sila semak sistem untuk maklumat lanjut.</p>
          <br/>
          <p>Terima kasih,</p>
          <p>Sistem Smart Lab</p>
        `;

        const targetEmail = booking.guru_email || 'ahmad@sekolah.edu.my'; // Fallback for older mock data

        const response = await fetch('/api/send-email', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            to: targetEmail,
            subject: `Status Tempahan Makmal: ${status === 'Approved' ? 'Diluluskan' : 'Ditolak'}`,
            html: emailHtml
          })
        });
        
        if (response.ok) {
          alert(`Notifikasi emel telah dihantar kepada ${targetEmail}`);
        } else {
          console.error("Failed to send email notification");
        }
      } catch (error) {
        console.error("Failed to send email notification", error);
      }
    }
  };

  return (
    <DataContext.Provider value={{ experiments, inventory, bookings, addBooking, updateBookingStatus }}>
      {children}
    </DataContext.Provider>
  );
}

export function useData() {
  const context = useContext(DataContext);
  if (context === undefined) {
    throw new Error('useData must be used within a DataProvider');
  }
  return context;
}

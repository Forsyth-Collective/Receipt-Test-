/*
Receipt Generator - Single-file React app (App.jsx)

Instructions:
1. Create a React project (Vite or Create React App).
   e.g. with Vite:
     npm create vite@latest receipt-generator -- --template react
     cd receipt-generator
2. Install dependencies:
     npm install html2canvas jspdf react-signature-canvas
3. Add Tailwind CSS per its installation guide (or use plain CSS).
4. Replace src/App.jsx with this file. Run: npm run dev or npm start
5. Deploy to Vercel / Netlify for online access.

Notes:
- This component handles seller/buyer info, item/service modes, VAT calculation,
  image uploads (preview), signature capture and PDF generation.
- PDF uses html2canvas + jsPDF to snapshot the receipt area and save as PDF.
*/

import React, { useState, useRef } from 'react';
import SignaturePad from 'react-signature-canvas';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';

export default function App() {
  const initialPerson = {
    firstName: '', lastName: '', propNumber: '', company: '', addr1: '', addr2: '', addr3: '', town: '', county: '', postcode: '', country: '', telephone: '', email: ''
  };

  const [seller, setSeller] = useState({ ...initialPerson });
  const [buyer, setBuyer] = useState({ ...initialPerson });
  const [channel, setChannel] = useState('item'); // 'item' or 'service'

  // Item-specific
  const [item, setItem] = useState({ name: '', description: '', condition: '', cost: 0, delivery: 0, vatRegistered: false, vatNumber: '', vatRate: 20 });
  const [itemImages, setItemImages] = useState([]);

  // Service-specific
  const [serviceVAT, setServiceVAT] = useState({ vatRegistered: false, vatNumber: '', vatRate: 20 });
  const [serviceItems, setServiceItems] = useState([{ name: '', description: '', cost: 0 }]);
  const [serviceImages, setServiceImages] = useState([]);

  const [onlineSite, setOnlineSite] = useState('');

  const sellerSigRef = useRef(null);
  const buyerSigRef = useRef(null);
  const receiptRef = useRef(null);

  // Helpers
  const fmt = (n) => Number(n || 0);
  const currency = (n) => '£' + fmt(n).toFixed(2);

  // Item computations
  const itemVATAmount = () => {
    if (!item.vatRegistered) return 0;
    const base = fmt(item.cost) + fmt(item.delivery);
    return (base * fmt(item.vatRate) / 100);
  };
  const itemTotal = () => fmt(item.cost) + fmt(item.delivery) + itemVATAmount();

  // Service computations
  const serviceSubtotal = () => serviceItems.reduce((s, it) => s + fmt(it.cost), 0);
  const serviceVATAmount = () => serviceVAT.vatRegistered ? (serviceSubtotal() * fmt(serviceVAT.vatRate) / 100) : 0;
  const serviceTotal = () => serviceSubtotal() + serviceVATAmount();

  // Handlers
  const handlePersonChange = (setter) => (e) => {
    const { name, value } = e.target; setter(prev => ({ ...prev, [name]: value }));
  };

  const handleItemChange = (e) => { const { name, value, type, checked } = e.target; setItem(prev => ({ ...prev, [name]: type === 'checkbox' ? checked : value })); };

  const handleServiceItemChange = (index, field, value) => {
    setServiceItems(prev => prev.map((it,i) => i===index ? { ...it, [field]: value } : it));
  };

  const addServiceItemsToCount = (count) => {
    const num = Math.max(1, Math.min(10, Number(count)));
    setServiceItems(prev => {
      const copy = [...prev];
      while (copy.length < num) copy.push({ name: '', description: '', cost: 0 });
      return copy.slice(0, num);
    });
  };

  const handleImageUpload = (e, setImages) => {
    const files = Array.from(e.target.files).slice(0, 10);
    const readers = files.map(f => ({ file: f, url: URL.createObjectURL(f) }));
    setImages(readers);
  };

  const clearSign = (ref) => { if (ref.current) ref.current.clear(); };

  const generatePDF = async () => {
    // Ensure signatures drawn are converted to images and included in the receipt DOM
    const receiptEl = receiptRef.current;
    if (!receiptEl) return;

    // small scale down to improve PDF quality while keeping size manageable
    const canvas = await html2canvas(receiptEl, { scale: 2, useCORS: true, allowTaint: true });
    const imgData = canvas.toDataURL('image/png');
    const pdf = new jsPDF('p', 'mm', 'a4');
    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();

    // Fit image into A4 preserving aspect ratio
    const imgProps = pdf.getImageProperties(imgData);
    const imgWidthMm = pageWidth - 20; // margin 10mm each side
    const imgHeightMm = (imgProps.height * imgWidthMm) / imgProps.width;

    pdf.addImage(imgData, 'PNG', 10, 10, imgWidthMm, imgHeightMm);
    pdf.save(`receipt_${new Date().toISOString().slice(0,19).replace(/[:T]/g,'-')}.pdf`);
  };

  // Render helpers for uploaded images
  const ImagePreviewGrid = ({ images }) => (
    <div className="grid grid-cols-3 gap-2 mt-2">
      {images.map((im, i) => (
        <div key={i} className="border rounded p-1">
          <img src={im.url} alt={`upload-${i}`} className="object-cover h-24 w-full" />
        </div>
      ))}
    </div>
  );

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-6xl mx-auto bg-white rounded-2xl shadow p-6 space-y-6">
        <h1 className="text-2xl font-semibold">Receipt Generator</h1>

        <section className="grid md:grid-cols-2 gap-4">
          <div>
            <h2 className="font-medium">Seller's Information</h2>
            <div className="grid grid-cols-2 gap-2 mt-2">
              {['firstName','lastName','propNumber','company','addr1','addr2','addr3','town','county','postcode','country','telephone','email'].map((k) => (
                <div key={k} className="col-span-2 sm:col-span-1">
                  <label className="block text-sm text-gray-600">{k.replace(/([A-Z])/g, ' $1').replace(/^./, s => s.toUpperCase())}</label>
                  <input name={k} value={seller[k]||''} onChange={handlePersonChange(setSeller)} className="mt-1 block w-full rounded-md border px-2 py-1" />
                </div>
              ))}
            </div>
          </div>

          <div>
            <h2 className="font-medium">Buyer's Information</h2>
            <div className="grid grid-cols-2 gap-2 mt-2">
              {['firstName','lastName','propNumber','company','addr1','addr2','addr3','town','county','postcode','country','telephone','email'].map((k) => (
                <div key={k} className="col-span-2 sm:col-span-1">
                  <label className="block text-sm text-gray-600">{k.replace(/([A-Z])/g, ' $1').replace(/^./, s => s.toUpperCase())}</label>
                  <input name={k} value={buyer[k]||''} onChange={handlePersonChange(setBuyer)} className="mt-1 block w-full rounded-md border px-2 py-1" />
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="border-t pt-4">
          <div className="flex gap-4 items-center">
            <label className="font-medium">Service or Item purchased:</label>
            <input value={onlineSite} onChange={(e)=>setOnlineSite(e.target.value)} placeholder="Online Purchased Site e.g. Facebook" className="rounded border px-2 py-1" />
            <div className="ml-auto flex gap-2">
              <label className={`px-3 py-1 rounded cursor-pointer ${channel==='item'?'bg-blue-600 text-white':''}`} onClick={() => setChannel('item')}>Item</label>
              <label className={`px-3 py-1 rounded cursor-pointer ${channel==='service'?'bg-blue-600 text-white':''}`} onClick={() => setChannel('service')}>Service</label>
            </div>
          </div>

          {channel === 'item' && (
            <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm text-gray-700">Item Name</label>
                <input name="name" value={item.name} onChange={handleItemChange} className="mt-1 block w-full rounded-md border px-2 py-1" />

                <label className="block text-sm text-gray-700 mt-2">Item Description</label>
                <textarea name="description" value={item.description} onChange={handleItemChange} className="mt-1 block w-full rounded-md border px-2 py-1" />

                <label className="block text-sm text-gray-700 mt-2">Item Condition</label>
                <input name="condition" value={item.condition} onChange={handleItemChange} className="mt-1 block w-full rounded-md border px-2 py-1" />

                <label className="block text-sm text-gray-700 mt-2">Item Cost £</label>
                <input type="number" step="0.01" name="cost" value={item.cost} onChange={handleItemChange} className="mt-1 block w-full rounded-md border px-2 py-1" />

                <label className="block text-sm text-gray-700 mt-2">Delivery Charge £</label>
                <input type="number" step="0.01" name="delivery" value={item.delivery} onChange={handleItemChange} className="mt-1 block w-full rounded-md border px-2 py-1" />

                <div className="mt-3">
                  <label className="inline-flex items-center">
                    <input type="checkbox" name="vatRegistered" checked={item.vatRegistered} onChange={handleItemChange} className="mr-2" /> VAT Registered
                  </label>
                  {item.vatRegistered && (
                    <div className="mt-2 space-y-2">
                      <input placeholder="VAT Number" name="vatNumber" value={item.vatNumber} onChange={handleItemChange} className="block w-full rounded-md border px-2 py-1" />
                      <div className="flex gap-2">
                        <select name="vatRate" value={item.vatRate} onChange={handleItemChange} className="rounded border px-2 py-1">
                          {[0,5,12.5,20].map(r => <option key={r} value={r}>{r}%</option>)}
                        </select>
                        <div className="px-2 py-1 bg-gray-100 rounded">VAT to add: <strong>{currency(itemVATAmount())}</strong></div>
                      </div>
                    </div>
                  )}
                </div>

                <div className="mt-4">
                  <div>Subtotal: <strong>{currency(fmt(item.cost) + fmt(item.delivery))}</strong></div>
                  <div>VAT: <strong>{currency(itemVATAmount())}</strong></div>
                  <div className="text-lg mt-2">Total: <strong>{currency(itemTotal())}</strong></div>
                </div>
              </div>

              <div>
                <label className="block text-sm text-gray-700">Upload Pictures of the item</label>
                <input type="file" accept="image/*" multiple onChange={(e)=>handleImageUpload(e, setItemImages)} className="mt-1" />
                <ImagePreviewGrid images={itemImages} />
              </div>
            </div>
          )}

          {channel === 'service' && (
            <div className="mt-4">
              <div className="flex gap-4 items-center">
                <label className="inline-flex items-center">
                  <input type="checkbox" checked={serviceVAT.vatRegistered} onChange={(e)=>setServiceVAT(prev=>({...prev, vatRegistered: e.target.checked}))} className="mr-2" /> VAT Registered
                </label>
                {serviceVAT.vatRegistered && (
                  <>
                    <input placeholder="VAT Number" value={serviceVAT.vatNumber} onChange={(e)=>setServiceVAT(prev=>({...prev, vatNumber: e.target.value}))} className="rounded border px-2 py-1" />
                    <select value={serviceVAT.vatRate} onChange={(e)=>setServiceVAT(prev=>({...prev, vatRate: Number(e.target.value)}))} className="rounded border px-2 py-1">
                      {[0,5,12.5,20].map(r => <option key={r} value={r}>{r}%</option>)}
                    </select>
                    <div className="px-2 py-1 bg-gray-100 rounded">VAT on subtotal: <strong>{currency(serviceVATAmount())}</strong></div>
                  </>
                )}
              </div>

              <div className="mt-3">
                <label>How many service items (1-10)</label>
                <select onChange={(e)=>addServiceItemsToCount(e.target.value)} className="ml-2 rounded border px-2 py-1">
                  {Array.from({length:10}, (_,i)=>i+1).map(n=> <option key={n} value={n}>{n}</option>)}
                </select>
              </div>

              <div className="mt-3 space-y-3">
                {serviceItems.map((it, idx) => (
                  <div key={idx} className="p-3 border rounded">
                    <div className="flex justify-between items-center">
                      <h4 className="font-medium">Service Item {idx+1}</h4>
                      <div>Cost: <strong>{currency(it.cost)}</strong></div>
                    </div>
                    <label className="block text-sm mt-2">Name</label>
                    <input value={it.name} onChange={(e)=>handleServiceItemChange(idx, 'name', e.target.value)} className="mt-1 block w-full rounded border px-2 py-1" />
                    <label className="block text-sm mt-2">Description</label>
                    <textarea value={it.description} onChange={(e)=>handleServiceItemChange(idx, 'description', e.target.value)} className="mt-1 block w-full rounded border px-2 py-1" />
                    <label className="block text-sm mt-2">Cost £</label>
                    <input type="number" step="0.01" value={it.cost} onChange={(e)=>handleServiceItemChange(idx, 'cost', Number(e.target.value))} className="mt-1 block w-full rounded border px-2 py-1" />
                  </div>
                ))}
              </div>

              <div className="mt-4">
                <div>Sub total: <strong>{currency(serviceSubtotal())}</strong></div>
                <div>VAT: <strong>{currency(serviceVATAmount())}</strong></div>
                <div className="text-lg mt-2">Total: <strong>{currency(serviceTotal())}</strong></div>
              </div>

              <div className="mt-4">
                <label>Upload pictures of the service carried out</label>
                <input type="file" accept="image/*" multiple onChange={(e)=>handleImageUpload(e, setServiceImages)} className="mt-1" />
                <ImagePreviewGrid images={serviceImages} />
              </div>
            </div>
          )}
        </section>

        <section className="border-t pt-4">
          <h2 className="font-medium">Signatures</h2>
          <div className="grid md:grid-cols-2 gap-4 mt-3">
            <div>
              <div className="border p-2">
                <div className="text-sm text-gray-600">Seller's Signature</div>
                <SignaturePad ref={sellerSigRef} canvasProps={{height:150, className:'w-full'}} />
                <div className="flex gap-2 mt-2">
                  <button onClick={()=>clearSign(sellerSigRef)} className="px-3 py-1 rounded bg-gray-200">Clear</button>
                </div>
              </div>
            </div>

            <div>
              <div className="border p-2">
                <div className="text-sm text-gray-600">Buyer's Signature</div>
                <SignaturePad ref={buyerSigRef} canvasProps={{height:150, className:'w-full'}} />
                <div className="flex gap-2 mt-2">
                  <button onClick={()=>clearSign(buyerSigRef)} className="px-3 py-1 rounded bg-gray-200">Clear</button>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-6 flex justify-end gap-3">
            <button onClick={generatePDF} className="px-4 py-2 rounded bg-green-600 text-white">Generate Receipt (PDF)</button>
          </div>
        </section>

        <section className="mt-6">
          <h2 className="font-medium">Receipt Preview (what will be exported)</h2>
          <div ref={receiptRef} className="mt-3 p-4 border rounded bg-white text-black">
            <div className="flex justify-between items-start">
              <div>
                <h3 className="text-lg font-semibold">Receipt</h3>
                <div className="text-sm text-gray-600">Generated: {new Date().toLocaleString()}</div>
              </div>
              <div className="text-sm text-right">
                <div>Online site: <strong>{onlineSite}</strong></div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 mt-4">
              <div>
                <h4 className="font-semibold">Seller</h4>
                <div>{seller.firstName} {seller.lastName}</div>
                <div>{seller.company}</div>
                <div>{seller.addr1}</div>
                <div>{seller.addr2}</div>
                <div>{seller.town} {seller.postcode}</div>
                <div>Tel: {seller.telephone}</div>
                <div>{seller.email}</div>
              </div>
              <div>
                <h4 className="font-semibold">Buyer</h4>
                <div>{buyer.firstName} {buyer.lastName}</div>
                <div>{buyer.company}</div>
                <div>{buyer.addr1}</div>
                <div>{buyer.addr2}</div>
                <div>{buyer.town} {buyer.postcode}</div>
                <div>Tel: {buyer.telephone}</div>
                <div>{buyer.email}</div>
              </div>
            </div>

            <div className="mt-4">
              {channel === 'item' ? (
                <div>
                  <h4 className="font-semibold">Item</h4>
                  <div>Name: {item.name}</div>
                  <div>Description: {item.description}</div>
                  <div>Condition: {item.condition}</div>
                  <div>Cost: {currency(item.cost)}</div>
                  <div>Delivery: {currency(item.delivery)}</div>
                  <div>VAT: {currency(itemVATAmount())}</div>
                  <div className="text-lg mt-2">Total: <strong>{currency(itemTotal())}</strong></div>
                  {itemImages.length>0 && <div className="mt-2"><strong>Images:</strong><div className="flex gap-2 mt-2">{itemImages.map((im,i)=>(<img key={i} src={im.url} alt={i} style={{height:60}}/>))}</div></div>}
                </div>
              ) : (
                <div>
                  <h4 className="font-semibold">Service</h4>
                  {serviceItems.map((it,i)=>(
                    <div key={i} className="mt-2">
                      <div><strong>{it.name || `Service ${i+1}`}</strong> — {it.description}</div>
                      <div>Cost: {currency(it.cost)}</div>
                    </div>
                  ))}
                  <div className="mt-2">Sub total: {currency(serviceSubtotal())}</div>
                  <div>VAT: {currency(serviceVATAmount())}</div>
                  <div className="text-lg mt-2">Total: <strong>{currency(serviceTotal())}</strong></div>
                  {serviceImages.length>0 && <div className="mt-2"><strong>Images:</strong><div className="flex gap-2 mt-2">{serviceImages.map((im,i)=>(<img key={i} src={im.url} alt={i} style={{height:60}}/>))}</div></div>}
                </div>
              )}
            </div>

            <div className="mt-6 grid grid-cols-2 gap-4">
              <div className="text-center">
                <div className="text-sm text-gray-600">Seller Signature</div>
                <div className="border mt-2 p-2">
                  {sellerSigRef.current ? <img src={sellerSigRef.current.getTrimmedCanvas().toDataURL('image/png')} alt="seller-sig" style={{width:'100%',height:80,objectFit:'contain'}}/> : <div style={{height:80}}></div>}
                </div>
              </div>
              <div className="text-center">
                <div className="text-sm text-gray-600">Buyer Signature</div>
                <div className="border mt-2 p-2">
                  {buyerSigRef.current ? <img src={buyerSigRef.current.getTrimmedCanvas().toDataURL('image/png')} alt="buyer-sig" style={{width:'100%',height:80,objectFit:'contain'}}/> : <div style={{height:80}}></div>}
                </div>
              </div>
            </div>

          </div>
        </section>

        <footer className="text-xs text-gray-500 text-center">Receipt Generator • export as PDF. Deploy on Vercel / Netlify for online access.</footer>
      </div>
    </div>
  );
}

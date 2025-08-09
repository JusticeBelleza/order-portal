import React, { useState, useEffect, useRef } from 'react';
import ReactDOM from 'react-dom';
import { Search, Plus, Trash2, CheckSquare, FileDown, UserPlus, Edit, X, ChevronDown, Loader2, MessageSquare, Users, Upload, ChevronLeft, ChevronRight } from 'lucide-react';
import jsPDF from "jspdf";
import autoTable from 'jspdf-autotable';

/**
 * NOTE FOR USERS:
 * This React application is designed to work with a specific WordPress backend.
 * The `ajaxUrl` prop passed to the main App component should point to your
 * WordPress `admin-ajax.php` file (e.g., "https://your-site.com/wp-admin/admin-ajax.php").
 * All API functions are configured to interact with the AJAX actions defined in the
 * original PHP plugin file, plus new ones for client management.
 */

// --- API UTILITY FUNCTIONS ---
// This object centralizes all communication with the WordPress backend.
const api = {
  /**
   * Helper function to build URL-encoded parameters for POST requests.
   * @param {object} data - The data to encode.
   * @returns {URLSearchParams} - The encoded parameters.
   */
  _buildParams: (data) => {
    const params = new URLSearchParams();
    for (const key in data) {
      if (Object.hasOwnProperty.call(data, key)) {
        if (Array.isArray(data[key])) {
            data[key].forEach(item => params.append(`${key}[]`, item));
        } else {
            params.append(key, data[key]);
        }
      }
    }
    return params;
  },

  /**
   * Searches for products by name or SKU.
   * @param {string} term - The search term.
   * @param {string} ajaxUrl - The URL of the WordPress AJAX handler.
   * @returns {Promise<Array>} - A promise that resolves to an array of product suggestions.
   */
  searchProducts: async (term, ajaxUrl) => {
    const params = api._buildParams({ action: 'autocomplete_products', term });
    const response = await fetch(`${ajaxUrl}?${params}`);
    return await response.json();
  },

  /**
   * Gets variation attributes for a variable product.
   * @param {number} productId - The ID of the variable product.
   * @param {string} ajaxUrl - The URL of the WordPress AJAX handler.
   * @returns {Promise<object>} - A promise that resolves to the variation data.
   */
  getVariationAttributes: async (productId, ajaxUrl) => {
    const params = api._buildParams({ action: 'get_product_variation_attributes', product_id: productId });
    const response = await fetch(`${ajaxUrl}?${params}`);
    return await response.json();
  },

  /**
   * Searches for clients by name, agency, or ID.
   * @param {string} term - The search term.
   * @param {string} ajaxUrl - The URL of the WordPress AJAX handler.
   * @returns {Promise<Array>} - A promise that resolves to an array of client suggestions.
   */
  searchClients: async (term, ajaxUrl) => {
    const params = api._buildParams({ action: 'autocomplete_clients', term });
    const response = await fetch(`${ajaxUrl}?${params}`);
    return await response.json();
  },

  /**
   * Fetches the full details for a single client by their ID.
   * @param {number} clientId - The ID of the client.
   * @param {string} ajaxUrl - The URL of the WordPress AJAX handler.
   * @returns {Promise<object>} - A promise that resolves to the client's data.
   */
  getClientById: async (clientId, ajaxUrl) => {
    const params = api._buildParams({ action: 'get_client_by_id', client_id: clientId });
    const response = await fetch(`${ajaxUrl}?${params}`);
    return await response.json();
  },

  /**
   * Saves a new client to the database.
   * @param {object} clientData - The data for the new client.
   * @param {string} ajaxUrl - The URL of the WordPress AJAX handler.
   * @returns {Promise<object>} - A promise that resolves to the server's response.
   */
  saveClient: async (clientData, ajaxUrl) => {
    const params = api._buildParams({ action: 'save_new_client', ...clientData });
    const response = await fetch(ajaxUrl, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: params });
    return await response.json();
  },

  /**
   * Updates an existing client's details in the database.
   * @param {object} clientData - The updated data for the client.
   * @param {string} ajaxUrl - The URL of the WordPress AJAX handler.
   * @returns {Promise<object>} - A promise that resolves to the server's response.
   */
  updateClient: async (clientData, ajaxUrl) => {
    const params = api._buildParams({ action: 'update_client', ...clientData });
    const response = await fetch(ajaxUrl, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: params });
    return await response.json();
  },

  /**
   * Deletes a client from the database by their ID.
   * @param {number} clientId - The ID of the client to delete.
   * @param {string} ajaxUrl - The URL of the WordPress AJAX handler.
   * @returns {Promise<object>} - A promise that resolves to the server's response.
   */
  deleteClient: async (clientId, ajaxUrl) => {
    const params = api._buildParams({ action: 'delete_client_by_id', client_id: clientId });
    const response = await fetch(ajaxUrl, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: params });
    return await response.json();
  },
  
  /**
   * Fetches all clients from the database.
   * @param {string} ajaxUrl - The URL of the WordPress AJAX handler.
   * @returns {Promise<object>} - A promise that resolves to the list of all clients.
   */
  getAllClients: async (ajaxUrl) => {
    const params = api._buildParams({ action: 'get_all_clients' });
    const response = await fetch(`${ajaxUrl}?${params}`);
    return await response.json();
  },

  /**
   * Deletes multiple clients from the database.
   * @param {Array<number>} clientIds - An array of client IDs to delete.
   * @param {string} ajaxUrl - The URL of the WordPress AJAX handler.
   * @returns {Promise<object>} - A promise that resolves to the server's response.
   */
  batchDeleteClients: async (clientIds, ajaxUrl) => {
    const params = api._buildParams({ action: 'batch_delete_clients', client_ids: clientIds });
    const response = await fetch(ajaxUrl, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: params });
    return await response.json();
  },

  /**
   * Uploads a batch of new clients to the database.
   * @param {Array<object>} clientsData - An array of new client objects.
   * @param {string} ajaxUrl - The URL of the WordPress AJAX handler.
   * @returns {Promise<object>} - A promise that resolves to the server's response.
   */
  batchUploadClients: async (clientsData, ajaxUrl) => {
    const response = await fetch(ajaxUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'batch_upload_clients', clients: clientsData }),
    });
    return await response.json();
  },
};

// --- HELPER COMPONENTS ---

/**
 * A reusable Modal component for pop-up dialogs.
 */
const Modal = ({ show, onClose, title, children }) => {
  if (!show) return null;
  return ReactDOM.createPortal(
    <>
      <div className="fixed inset-0 bg-black bg-opacity-50 z-40 transition-opacity" onClick={onClose}></div>
      <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-white rounded-xl shadow-2xl z-50 w-11/12 max-w-3xl transform transition-all">
        <div className="flex justify-between items-center p-5 border-b border-gray-200">
          <h3 className="text-xl font-semibold text-gray-800">{title}</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-700 p-1 rounded-full transition-colors"><X size={24} /></button>
        </div>
        <div className="p-6 max-h-[70vh] overflow-y-auto">{children}</div>
      </div>
    </>,
    document.body
  );
};

// --- MAIN COMPONENTS ---

/**
 * Manages all client-related information and actions.
 */
const ClientManager = ({ clientInfo, setClientInfo, setNotification, selectedClientId, setSelectedClientId, ajaxUrl }) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalClientData, setModalClientData] = useState({});
  const [searchTerm, setSearchTerm] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const searchTimeoutRef = useRef(null);

  const handleInputChange = (e) => setClientInfo(prev => ({ ...prev, [e.target.id]: e.target.value }));
  const handleModalInputChange = (e) => setModalClientData(prev => ({...prev, [e.target.id.replace('modal-', '')]: e.target.value}));

  const handleSearchChange = (e) => {
      const value = e.target.value;
      setSearchTerm(value);
      if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
      if (value.length > 0) {
          setIsSearching(true);
          searchTimeoutRef.current = setTimeout(async () => {
              try {
                  const results = await api.searchClients(value, ajaxUrl);
                  setSuggestions(results);
              } catch (error) {
                  console.error("Failed to search clients:", error);
                  setNotification({ show: true, message: 'Error searching for clients.', type: 'error' });
              } finally {
                  setIsSearching(false);
              }
          }, 300);
      } else {
          setSuggestions([]);
          setSelectedClientId(null);
          setClientInfo({});
          setIsSearching(false);
      }
  };

  const handleSelectSuggestion = async (client) => {
      setSearchTerm(client.value);
      setSelectedClientId(client.client_id);
      setSuggestions([]);
      try {
          const response = await api.getClientById(client.client_id, ajaxUrl);
          if (response.success) {
              setClientInfo(response.data);
              setNotification({ show: true, message: 'Client data loaded!', type: 'success' });
          } else {
              setNotification({ show: true, message: response.data.message || 'Client not found.', type: 'error' });
          }
      } catch (error) {
          console.error("Failed to get client by ID:", error);
          setNotification({ show: true, message: 'Error loading client data.', type: 'error' });
      }
  };
  
  const handleSaveClient = async () => {
      if (!modalClientData.agency_name || !modalClientData.client_name) {
          setNotification({ show: true, message: 'Agency Name and Client Name are required.', type: 'error' });
          return;
      }
      try {
          const response = await api.saveClient(modalClientData, ajaxUrl);
          if (response.success) {
              setNotification({ show: true, message: response.data.message, type: 'success' });
              setIsModalOpen(false);
              setClientInfo({ ...modalClientData, id: response.data.client_id });
              setSelectedClientId(response.data.client_id);
              setSearchTerm(response.data.agency_name);
          } else {
              setNotification({ show: true, message: response.data.message || 'Error saving client.', type: 'error' });
          }
      } catch (error) {
          console.error("Failed to save client:", error);
          setNotification({ show: true, message: 'An error occurred while saving.', type: 'error' });
      }
  };
  
  const handleUpdateClient = async () => {
      if (!selectedClientId) {
          setNotification({ show: true, message: 'Please load a client before updating.', type: 'error' });
          return;
      }
      try {
          const response = await api.updateClient({ ...clientInfo, client_id: selectedClientId }, ajaxUrl);
          setNotification({ show: true, message: response.data.message || 'Error updating client.', type: response.success ? 'success' : 'error' });
      } catch (error) {
          console.error("Failed to update client:", error);
          setNotification({ show: true, message: 'An error occurred while updating.', type: 'error' });
      }
  };

  const handleDeleteClient = async () => {
      if (!selectedClientId) {
          setNotification({ show: true, message: 'Please load a client to delete.', type: 'error' });
          return;
      }
      if (!window.confirm('Are you sure you want to delete this client? This action cannot be undone.')) {
          return;
      }
      try {
          const response = await api.deleteClient(selectedClientId, ajaxUrl);
           if (response.success) {
              setNotification({ show: true, message: response.data.message, type: 'success' });
              setClientInfo({});
              setSelectedClientId(null);
              setSearchTerm('');
          } else {
              setNotification({ show: true, message: response.data.message || 'Error deleting client.', type: 'error' });
          }
      } catch (error) {
          console.error("Failed to delete client:", error);
          setNotification({ show: true, message: 'An error occurred while deleting.', type: 'error' });
      }
  };
  
  const inputClass = "w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-shadow text-gray-700 placeholder-gray-400";
  const baseButton = "flex items-center justify-center gap-2 px-4 py-2 font-semibold rounded-lg transition-colors";
  const solidButton = `${baseButton} text-white`;
  const outlineButton = `${baseButton} bg-transparent border hover:text-black`;

  return (
    <div className="bg-white p-4 sm:p-6 rounded-xl shadow-lg mb-8">
      <h2 className="text-2xl font-bold text-gray-800 mb-6">Client Information</h2>
      <div className="relative mb-6">
        <label htmlFor="client-search" className="block text-sm font-medium text-gray-600 mb-1">Search Client</label>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
          <input type="text" id="client-search" value={searchTerm} onChange={handleSearchChange} placeholder="Search by Agency, Client Name, or ID..." className={`${inputClass} pl-10`} />
           {isSearching && <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 animate-spin" size={20} />}
        </div>
        {suggestions.length > 0 && (
          <ul className="absolute z-10 w-full bg-white border border-gray-200 rounded-lg mt-1 shadow-lg max-h-60 overflow-y-auto">
            {suggestions.map((s, i) => <li key={i} onClick={() => handleSelectSuggestion(s)} className="px-4 py-3 hover:bg-blue-50 cursor-pointer text-sm">{s.label}</li>)}
          </ul>
        )}
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
        <input type="text" id="agency_name" value={clientInfo.agency_name || ''} onChange={handleInputChange} placeholder="Agency Name" className={inputClass} />
        <div className="relative">
            <select id="location_type" value={clientInfo.location_type || ''} onChange={handleInputChange} className={`${inputClass} appearance-none`}>
              <option value="">Select Location Type</option><option value="ALF">ALF</option><option value="Home">Home</option><option value="SNF">SNF</option><option value="Others">Others</option>
            </select>
            <ChevronDown className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
        </div>
        {clientInfo.location_type === 'Others' && <input type="text" id="location_other" value={clientInfo.location_other || ''} onChange={handleInputChange} placeholder="Specify Other Location" className={`${inputClass} md:col-span-2 lg:col-span-1`} />}
        <input type="text" id="client_name" value={clientInfo.client_name || ''} onChange={handleInputChange} placeholder="Client/Patient Name" className={inputClass} />
        <input type="text" id="client_phone" value={clientInfo.client_phone || ''} onChange={handleInputChange} placeholder="Client Phone Number" className={inputClass} />
        <input type="text" id="delivery_address" value={clientInfo.delivery_address || ''} onChange={handleInputChange} placeholder="Delivery Address" className={`${inputClass} md:col-span-2 lg:col-span-1`} />
        <input type="email" id="email" value={clientInfo.email || ''} onChange={handleInputChange} placeholder="Email" className={`${inputClass} md:col-span-2 lg:col-span-1`} />
      </div>
      <div className="flex flex-col sm:flex-row flex-wrap gap-3">
        <button onClick={() => { setModalClientData({}); setIsModalOpen(true); }} className={`${solidButton} bg-blue-600 hover:bg-blue-700`}><UserPlus size={18} /> Add Client</button>
        <button onClick={handleUpdateClient} className={`${outlineButton} border-green-500 text-green-600 hover:bg-green-50`}><Edit size={18} /> Update Client</button>
        <button onClick={handleDeleteClient} className={`${outlineButton} border-red-500 text-red-600 hover:bg-red-50`}><Trash2 size={18} /> Delete Client</button>
      </div>
      <Modal show={isModalOpen} onClose={() => setIsModalOpen(false)} title="Add New Client">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
              <input type="text" id="modal-agency_name" value={modalClientData.agency_name || ''} onChange={handleModalInputChange} placeholder="Agency Name" className={inputClass} />
              <div className="relative">
                  <select id="modal-location_type" value={modalClientData.location_type || ''} onChange={handleModalInputChange} className={`${inputClass} appearance-none`}>
                      <option value="">Select Location Type</option><option value="ALF">ALF</option><option value="Home">Home</option><option value="SNF">SNF</option><option value="Others">Others</option>
                  </select>
                  <ChevronDown className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
              </div>
              {modalClientData.location_type === 'Others' && <input type="text" id="modal-location_other" value={modalClientData.location_other || ''} onChange={handleModalInputChange} placeholder="Specify Other Location" className={`${inputClass} md:col-span-2 lg:col-span-1`} />}
              <input type="text" id="modal-client_name" value={modalClientData.client_name || ''} onChange={handleModalInputChange} placeholder="Client/Patient Name" className={inputClass} />
              <input type="text" id="modal-client_phone" value={modalClientData.client_phone || ''} onChange={handleModalInputChange} placeholder="Client Phone Number" className={inputClass} />
              <input type="text" id="modal-delivery_address" value={modalClientData.delivery_address || ''} onChange={handleModalInputChange} placeholder="Delivery Address" className={`${inputClass} md:col-span-2 lg:col-span-1`} />
              <input type="email" id="modal-email" value={modalClientData.email || ''} onChange={handleModalInputChange} placeholder="Email" className={`${inputClass} md:col-span-2 lg:col-span-1`} />
          </div>
          <div className="flex justify-end gap-4">
              <button onClick={() => setIsModalOpen(false)} className={`${solidButton} bg-gray-500 hover:bg-gray-600`}>Cancel</button>
              <button onClick={handleSaveClient} className={`${solidButton} bg-green-500 hover:bg-green-600`}>Save Client</button>
          </div>
      </Modal>
    </div>
  );
};

/**
 * Renders a single row in the product table.
 */
const ProductRow = ({ row, onUpdate, onSelect, ajaxUrl }) => {
    const [suggestions, setSuggestions] = useState([]);
    const [isLoading, setIsLoading] = useState(false);
    const productSearchTimeoutRef = useRef(null);

    const inputClass = "w-full p-2 border border-gray-300 rounded-md focus:ring-1 focus:ring-blue-500 focus:border-blue-500 transition-shadow text-gray-700 placeholder-gray-400 text-sm";

    const handleInputChange = (e) => {
        const { name, value } = e.target;
        onUpdate(row.id, { [name]: value });
    };

    const handleProductNameChange = (e) => {
        const value = e.target.value;
        onUpdate(row.id, { productName: value, productId: null, isVariable: false, sku: '', size: '', packaging: '', sizes: [], packs: [], variations: null });
        setSuggestions([]);
        if (productSearchTimeoutRef.current) clearTimeout(productSearchTimeoutRef.current);
        if (value.length > 1) {
            setIsLoading(true);
            productSearchTimeoutRef.current = setTimeout(async () => {
                try {
                    const results = await api.searchProducts(value, ajaxUrl);
                    setSuggestions(results);
                } catch (error) {
                    console.error("Failed to search products:", error);
                } finally {
                    setIsLoading(false);
                }
            }, 300);
        } else {
            setIsLoading(false);
        }
    };

    const handleSelectProduct = async (product) => {
        onUpdate(row.id, { 
            productName: product.value, sku: product.sku, productId: product.id, 
            isVariable: product.is_variable, size: '', packaging: '', sizes: [], packs: [], variations: null, sizeAttrKey: null, packAttrKey: null
        });
        setSuggestions([]);
        if (product.is_variable) {
            try {
                const response = await api.getVariationAttributes(product.id, ajaxUrl);
                if (response.success && response.data.variations) {
                    const variations = response.data.variations;
                    const allAttributeOptions = {};
                    variations.forEach(variation => {
                        for (const attrKey in variation.attributes) {
                            if (!allAttributeOptions[attrKey]) {
                                allAttributeOptions[attrKey] = new Set();
                            }
                            if (variation.attributes[attrKey]) {
                                allAttributeOptions[attrKey].add(variation.attributes[attrKey]);
                            }
                        }
                    });

                    let sizeAttrKey = null;
                    let packAttrKey = null;
                    for (const key in allAttributeOptions) {
                        const lowerKey = key.toLowerCase();
                        if (lowerKey.includes('size')) sizeAttrKey = key;
                        if (lowerKey.includes('pack') || lowerKey.includes('quantity')) packAttrKey = key;
                    }

                    onUpdate(row.id, {
                        sizes: sizeAttrKey ? Array.from(allAttributeOptions[sizeAttrKey]) : [],
                        packs: packAttrKey ? Array.from(allAttributeOptions[packAttrKey]) : [],
                        variations: variations,
                        sizeAttrKey: sizeAttrKey,
                        packAttrKey: packAttrKey
                    });
                } else {
                    console.error('API call for variations failed or data is missing.', response);
                }
            } catch (error) {
                console.error('An error occurred during the fetch for variations:', error);
            }
        }
    };
    
    useEffect(() => {
        if (!row.isVariable || !row.variations) return;

        const { size, packaging, variations, sizeAttrKey, packAttrKey } = row;

        if ((sizeAttrKey && !size) || (packAttrKey && !packaging)) {
            return;
        }

        const matchedVariation = variations.find(v => {
            let sizeMatch = sizeAttrKey ? v.attributes[sizeAttrKey] === size : true;
            let packMatch = packAttrKey ? v.attributes[packAttrKey] === packaging : true;
            return sizeMatch && packMatch;
        });

        if (matchedVariation && matchedVariation.sku) {
            onUpdate(row.id, { sku: matchedVariation.sku });
        } else if ((sizeAttrKey && size) || (packAttrKey && packaging)) {
            onUpdate(row.id, { sku: 'Invalid combo' });
        }
    }, [row.size, row.packaging, row.isVariable, row.variations, row.sizeAttrKey, row.packAttrKey, onUpdate, row.id]);


    const renderCell = (label, content) => (
        <div className="flex flex-col justify-start items-start py-2 px-3 lg:p-0 lg:table-cell lg:align-middle lg:px-2 lg:py-3 border-b lg:border-none">
            <span className="font-bold text-gray-600 lg:hidden mb-1">{label}</span>
            <div className="w-full">{content}</div>
        </div>
    );

    return (
        <div className="block lg:table-row bg-white rounded-lg shadow-md lg:shadow-none mb-4 lg:mb-0 lg:border-b lg:border-gray-200 lg:hover:bg-gray-50 transition-colors">
            {renderCell('Select', <input type="checkbox" checked={row.selected} onChange={() => onSelect(row.id)} className="h-5 w-5 rounded border-gray-300 text-blue-600 focus:ring-blue-500" />)}
            {renderCell('Product', 
                <div className="relative w-full">
                    <input type="text" name="productName" value={row.productName} onChange={handleProductNameChange} placeholder="Search..." className={inputClass} />
                    {isLoading && <Loader2 className="absolute right-2 top-2.5 text-gray-400 animate-spin" size={18}/>}
                    {suggestions.length > 0 && (
                        <ul className="absolute z-20 w-full bg-white border mt-1 rounded-md shadow-lg max-h-48 overflow-y-auto">
                            {suggestions.map(s => <li key={s.id} onClick={() => handleSelectProduct(s)} className="p-2 hover:bg-blue-50 cursor-pointer text-sm">{s.label}</li>)}
                        </ul>
                    )}
                </div>
            )}
            {renderCell('SKU', <input type="text" name="sku" value={row.sku} readOnly className={`${inputClass} bg-gray-100 w-full`} />)}
            {renderCell('Size', 
                <select name="size" value={row.size} onChange={handleInputChange} disabled={!row.isVariable || !row.sizes || row.sizes.length === 0} className={`${inputClass} bg-white disabled:bg-gray-100 w-full`}>
                    <option value="">{row.isVariable ? 'Select' : 'N/A'}</option>
                    {(row.sizes || []).map(s => <option key={s} value={s}>{s}</option>)}
                </select>
            )}
            {renderCell('Packaging', 
                <select name="packaging" value={row.packaging} onChange={handleInputChange} disabled={!row.isVariable || !row.packs || row.packs.length === 0} className={`${inputClass} bg-white disabled:bg-gray-100 w-full`}>
                    <option value="">{row.isVariable ? 'Select' : 'N/A'}</option>
                    {(row.packs || []).map(p => <option key={p} value={p}>{p}</option>)}
                </select>
            )}
            {renderCell('Quantity', <input type="number" name="quantity" value={row.quantity} onChange={handleInputChange} min="0" className={`${inputClass} w-24`} />)}
            {renderCell('Note', <input type="text" name="note" value={row.note} onChange={handleInputChange} placeholder="Note" className={`${inputClass} w-full`} />)}
        </div>
    );
};

/**
 * The main table component for managing product orders.
 */
const ProductTable = ({ rows, setRows, clientInfo, setNotification, generalNotes, ajaxUrl }) => {
    const baseButton = "flex items-center justify-center gap-2 px-4 py-2 font-semibold rounded-lg transition-colors";
    const solidButton = `${baseButton} text-white`;
    const outlineButton = `${baseButton} bg-transparent border hover:text-black`;

    const addRow = () => setRows(prev => [...prev, { id: Date.now(), selected: false, productName: '', sku: '', size: '', packaging: '', quantity: 1, note: '', productId: null, isVariable: false, sizes: [], packs: [], variations: null, sizeAttrKey: null, packAttrKey: null }]);
    const updateRow = (id, updatedValues) => setRows(prev => prev.map(row => row.id === id ? { ...row, ...updatedValues } : row));
    const removeSelectedRows = () => setRows(prev => prev.filter(row => !row.selected));
    const selectRow = (id) => setRows(prev => prev.map(row => row.id === id ? { ...row, selected: !row.selected } : row));
    const selectAll = () => {
        const allSelected = rows.every(row => row.selected);
        setRows(prev => prev.map(row => ({ ...row, selected: !allSelected })));
    };
    
    // ✅ FINAL generatePDF FUNCTION
    const generatePDF = () => {
        // --- 1. Validate the data first ---
        const selectedRows = rows.filter(row => row.selected);
        if (!clientInfo.agency_name || !clientInfo.client_name || !clientInfo.delivery_address) {
            setNotification({ show: true, message: 'Please ensure Agency Name, Client Name, and Delivery Address are filled.', type: 'error' });
            return;
        }
        if (selectedRows.length === 0) {
            setNotification({ show: true, message: 'Please select at least one product.', type: 'error' });
            return;
        }
        if (selectedRows.some(r => !r.productName || r.quantity <= 0 || (r.isVariable && ((r.sizeAttrKey && !r.size) || (r.packAttrKey && !r.packaging))))) {
            setNotification({ show: true, message: 'Ensure all selected products have a name, quantity > 0, and correct variations.', type: 'error' });
            return;
        }

        const buildAndSavePdf = (logoImage = null) => {
            const pdf = new jsPDF({ unit: "in", format: "letter" });
            const margin = 0.5;
            const pdfWidth = pdf.internal.pageSize.getWidth();
            
            // --- Header Section ---
            let logoHeight = 0;
            if (logoImage) {
                const logoWidth = 1.5;
                logoHeight = (logoImage.height / logoImage.width) * logoWidth;
                pdf.addImage(logoImage, 'PNG', margin, margin, logoWidth, logoHeight);
            }
            
            pdf.setFontSize(9);
            pdf.setTextColor(50, 50, 50);
            const address = [ "2169 Harbor St., Pittsburg, CA 94565", "Phone: 510-691-2694", "Fax: 925-291-6267", "www.tricoremedicalsupply.com" ];
            const addressBlock = pdf.splitTextToSize(address.join('\n'), 3); // Measure address block height
            const addressY = margin;
            pdf.text(address, pdf.internal.pageSize.getWidth() - margin, addressY, { align: 'right' });

            // Determine the starting Y position for content below the header
            const headerMaxY = Math.max(margin + logoHeight, addressY + (addressBlock.length * pdf.getLineHeight() / pdf.internal.scaleFactor));
            const headerYPosition = headerMaxY + 0.1; // Add a small gap

            // Add a horizontal line below the header
            pdf.setDrawColor(150);
            pdf.setLineWidth(0.01);
            pdf.line(margin, headerYPosition, pdfWidth - margin, headerYPosition);
            
            let currentY = headerYPosition + 0.3; // Start content below the line

            // --- Client Info Section ---
            pdf.setFontSize(14).setFont(undefined, 'bold');
            pdf.text("Client Information", margin, currentY);
            currentY += 0.15;

            const billingData = [
                ["Agency Name:", clientInfo.agency_name || 'N/A'],
                ["Client/Patient Name:", clientInfo.client_name || 'N/A'],
                ["Location:", clientInfo.location_type === 'Others' && clientInfo.location_other ? clientInfo.location_other : clientInfo.location_type || 'N/A'],
                ["Phone:", clientInfo.client_phone || 'N/A'],
                ["Address:", clientInfo.delivery_address || 'N/A'],
                ["Email:", clientInfo.email || 'N/A'],
            ];
            
            let billingTableBody = [];
            for (let i = 0; i < billingData.length; i += 2) {
                let row = [billingData[i][0], billingData[i][1]];
                if (billingData[i + 1]) {
                    row.push(billingData[i + 1][0], billingData[i + 1][1]);
                }
                billingTableBody.push(row);
            }

            autoTable(pdf, {
                startY: currentY,
                body: billingTableBody,
                theme: 'plain', // Use 'plain' theme to remove borders
                styles: { fontSize: 10, cellPadding: 0.05 },
                columnStyles: { 
                    0: { fontStyle: 'bold', cellWidth: 1.5 }, 
                    1: { cellWidth: 2.5 },
                    2: { fontStyle: 'bold', cellWidth: 1.5 },
                    3: { cellWidth: 2.5 }
                },
                margin: { left: margin },
            });
            currentY = pdf.lastAutoTable.finalY;

            // --- Order Details Section ---
            currentY += 0.4;
            pdf.setFontSize(14).setFont(undefined, 'bold');
            pdf.text("Order Details", margin, currentY);
            currentY += 0.15;

            const tableHead = [["Product Name", "SKU", "Size", "Packaging", "Qty", "Note"]];
            const tableBody = selectedRows.map(r => [ r.productName, r.sku, r.size || 'N/A', r.packaging || 'N/A', r.quantity, r.note ]);
            autoTable(pdf, {
                startY: currentY,
                head: tableHead,
                body: tableBody,
                headStyles: { fillColor: [0, 72, 167], fontStyle: 'bold', fontSize: 10, textColor: [255,255,255], halign: 'center' },
                bodyStyles: { fontSize: 9, cellPadding: 0.08, valign: 'top' },
                columnStyles: { 
                    0: { cellWidth: 2.2, halign: 'left' },
                    1: { cellWidth: 1, halign: 'center' },
                    2: { cellWidth: 0.8, halign: 'center' },
                    3: { cellWidth: 0.9, halign: 'center' },
                    4: { cellWidth: 0.7, halign: 'center' },
                    5: { cellWidth: 1.8, halign: 'left' }
                },
                margin: { left: margin, right: margin },
            });

            currentY = pdf.lastAutoTable.finalY;

            const pageCount = pdf.internal.getNumberOfPages();
            for (let i = 1; i <= pageCount; i++) {
                pdf.setPage(i);
                const pageHeight = pdf.internal.pageSize.getHeight();
                const pageWidth = pdf.internal.pageSize.getWidth();
                pdf.setFontSize(8);
                pdf.setTextColor(100);
                pdf.text(`Page ${i} of ${pageCount}`, margin, pageHeight - 0.2);
                pdf.text(`Date: ${new Date().toLocaleDateString('en-GB')}`, pageWidth - margin, pageHeight - 0.2, { align: 'right' });
            }

            pdf.setPage(pageCount);

            if (generalNotes) {
                currentY += 0.4;
                if (currentY + pdf.getTextDimensions("Additional Notes").h > pdf.internal.pageSize.getHeight() - margin) {
                    pdf.addPage();
                    currentY = margin;
                }
                pdf.setFontSize(12).setFont(undefined, 'bold').text("Additional Notes", margin, currentY);
                currentY += 0.2;
                pdf.setFontSize(10).setFont(undefined, 'normal');
                const splitNotes = pdf.splitTextToSize(generalNotes, pdf.internal.pageSize.getWidth() - margin * 2);
                pdf.text(splitNotes, margin, currentY);
                currentY += (splitNotes.length * pdf.getTextDimensions('M').h);
            }

            let signatureY = currentY + 0.5;
            if (signatureY > pdf.internal.pageSize.getHeight() - margin) {
                pdf.addPage();
                signatureY = margin + 0.5;
            }
            pdf.setFontSize(10).setFont(undefined, 'normal').text("Signed by: _____________________________", margin, signatureY);

            const agencyNameSlug = (clientInfo.agency_name || 'Order').replace(/[^a-zA-Z0-9_]/g, '_').substring(0, 50);
            const currentDate = new Date().toLocaleDateString('en-CA');
            pdf.save(`${agencyNameSlug}_${currentDate}.pdf`);
        };

        const logoUrl = 'https://tricoremedicalsupply.com/wp-content/uploads/2024/10/tricore-logo-resized.png';
        const img = new Image();
        img.crossOrigin = "anonymous";
        
        img.onload = function() {
            buildAndSavePdf(this);
        };
        
        img.onerror = function() {
            setNotification({ show: true, message: 'Logo failed to load. Generating PDF without it.', type: 'error' });
            buildAndSavePdf(null);
        };
        
        img.src = logoUrl;
    };

    const tableHeaders = ["Select", "Product", "SKU", "Size", "Packaging", "Quantity", "Note"];
    
    return (
        <div className="bg-white p-4 sm:p-6 rounded-xl shadow-lg">
            <h2 className="text-2xl font-bold text-gray-800 mb-6">Order Summary</h2>
            <div className="hidden lg:table w-full border-collapse">
                <div className="lg:table-header-group">
                    <div className="lg:table-row bg-gray-100 uppercase text-xs text-gray-700 font-semibold">
                        <div className="lg:table-cell p-3 text-center"><input type="checkbox" onChange={selectAll} checked={rows.length > 0 && rows.every(row => row.selected)} className="h-4 w-4 rounded" /></div>
                        {tableHeaders.slice(1).map(header => <div key={header} className="lg:table-cell p-3">{header}</div>)}
                    </div>
                </div>
                <div className="lg:table-row-group">
                    {rows.map(row => <ProductRow key={row.id} row={row} onUpdate={updateRow} onSelect={selectRow} ajaxUrl={ajaxUrl} />)}
                </div>
            </div>
            <div className="lg:hidden space-y-4">
                {rows.map(row => (
                    <div key={row.id} className="border border-gray-200 rounded-lg p-3 shadow-sm">
                        <ProductRow row={row} onUpdate={updateRow} onSelect={selectRow} ajaxUrl={ajaxUrl} />
                    </div>
                ))}
            </div>
            <div className="flex flex-col sm:flex-row flex-wrap gap-3 mt-6">
                <button onClick={addRow} className={`${solidButton} bg-blue-600 hover:bg-blue-700`}><Plus size={18} /> Add Row</button>
                <button onClick={removeSelectedRows} className={`${outlineButton} border-red-500 text-red-600 hover:bg-red-50`}><Trash2 size={18} /> Remove Selected</button>
                <button onClick={selectAll} className={`${outlineButton} border-gray-600 text-gray-600 hover:bg-gray-100`}><CheckSquare size={18} /> Select All</button>
                <button onClick={generatePDF} className={`${solidButton} bg-orange-500 hover:bg-orange-600`}><FileDown size={18} /> Download PDF</button>
            </div>
        </div>
    );
};

/**
 * A simple textarea component for adding general notes to the order.
 */
const NotesSection = ({ notes, setNotes }) => {
    const inputClass = "w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-shadow text-gray-700 placeholder-gray-400";
    return (
        <div className="bg-white p-4 sm:p-6 rounded-xl shadow-lg mt-8">
            <h2 className="text-2xl font-bold text-gray-800 mb-4 flex items-center gap-2">
                <MessageSquare size={24} className="text-blue-600"/>
                Additional Notes
            </h2>
            <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Add any special instructions or general notes for the order here..."
                className={`${inputClass} min-h-[120px]`}
            />
        </div>
    );
};

/**
 * A component for pagination controls.
 */
const PaginationControls = ({ currentPage, totalPages, onPageChange, itemsPerPage, onItemsPerPageChange, totalItems }) => {
    return (
        <nav className="flex flex-col md:flex-row items-center justify-between pt-4 text-sm text-gray-600" aria-label="Table navigation">
            <span className="font-normal mb-4 md:mb-0">
                Showing <span className="font-semibold text-gray-900">{totalItems > 0 ? (currentPage - 1) * itemsPerPage + 1 : 0}-{Math.min(currentPage * itemsPerPage, totalItems)}</span> of <span className="font-semibold text-gray-900">{totalItems}</span>
            </span>
            <div className="flex items-center space-x-4">
                <div className="flex items-center space-x-2">
                    <span>Rows:</span>
                    <select id="itemsPerPage" value={itemsPerPage} onChange={e => onItemsPerPageChange(Number(e.target.value))} className="bg-gray-50 border-gray-300 text-gray-900 rounded-lg focus:ring-blue-500 focus:border-blue-500 p-1.5 appearance-none text-center">
                        <option value="10">10</option>
                        <option value="30">30</option>
                        <option value="50">50</option>
                    </select>
                </div>
                <div className="flex items-center space-x-2">
                    <button onClick={() => onPageChange(currentPage - 1)} disabled={currentPage === 1} className="p-1.5 rounded-md disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-100">
                        <ChevronLeft size={16} />
                    </button>
                    <span>{currentPage} of {totalPages > 0 ? totalPages : 1}</span>
                    <button onClick={() => onPageChange(currentPage + 1)} disabled={currentPage === totalPages || totalPages === 0} className="p-1.5 rounded-md disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-100">
                        <ChevronRight size={16} />
                    </button>
                </div>
            </div>
        </nav>
    );
};


/**
 * A page for managing all clients, including batch operations.
 */
const ClientAdminPage = ({ ajaxUrl, setNotification }) => {
    const [clients, setClients] = useState([]);
    const [searchTerm, setSearchTerm] = useState("");
    const [selectedClients, setSelectedClients] = useState(new Set());
    const [isLoading, setIsLoading] = useState(true);
    const [currentPage, setCurrentPage] = useState(1);
    const [itemsPerPage, setItemsPerPage] = useState(10);
    const fileInputRef = useRef(null);

    const fetchClients = async () => {
        setIsLoading(true);
        try {
            const response = await api.getAllClients(ajaxUrl);
            if (response.success) {
                setClients(response.data);
            } else {
                setNotification({ show: true, message: response.message || 'Failed to load clients.', type: 'error' });
            }
        } catch (error) {
            setNotification({ show: true, message: 'An error occurred while fetching clients.', type: 'error' });
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        fetchClients();
    }, []);
    
    // Reset page to 1 when search term changes
    useEffect(() => {
        setCurrentPage(1);
    }, [searchTerm]);

    const filteredClients = clients.filter(client => {
        const term = searchTerm.toLowerCase();
        return (
            client.agency_name?.toLowerCase().includes(term) ||
            client.client_name?.toLowerCase().includes(term) ||
            client.email?.toLowerCase().includes(term) ||
            client.client_phone?.toLowerCase().includes(term) ||
            client.delivery_address?.toLowerCase().includes(term) ||
            client.id?.toString().includes(term)
        );
    });

    // Pagination logic
    const indexOfLastClient = currentPage * itemsPerPage;
    const indexOfFirstClient = indexOfLastClient - itemsPerPage;
    const currentClients = filteredClients.slice(indexOfFirstClient, indexOfLastClient);
    const totalPages = Math.ceil(filteredClients.length / itemsPerPage);

    const handleItemsPerPageChange = (number) => {
        setItemsPerPage(number);
        setCurrentPage(1); // Reset to first page
    };

    const handleSelectClient = (clientId) => {
        setSelectedClients(prev => {
            const newSelection = new Set(prev);
            if (newSelection.has(clientId)) {
                newSelection.delete(clientId);
            } else {
                newSelection.add(clientId);
            }
            return newSelection;
        });
    };

    const handleSelectAllOnPage = () => {
        const pageClientIds = currentClients.map(c => c.id);
        const allOnPageSelected = pageClientIds.every(id => selectedClients.has(id));

        setSelectedClients(prev => {
            const newSelection = new Set(prev);
            if (allOnPageSelected) {
                pageClientIds.forEach(id => newSelection.delete(id));
            } else {
                pageClientIds.forEach(id => newSelection.add(id));
            }
            return newSelection;
        });
    };

    const handleBatchDelete = async () => {
        if (selectedClients.size === 0) {
            setNotification({ show: true, message: 'Please select clients to delete.', type: 'error' });
            return;
        }
        if (window.confirm(`Are you sure you want to delete ${selectedClients.size} clients? This action cannot be undone.`)) {
            try {
                const response = await api.batchDeleteClients(Array.from(selectedClients), ajaxUrl);
                setNotification({ show: true, message: response.message || 'Batch delete status unknown.', type: response.success ? 'success' : 'error' });
                if (response.success) {
                    fetchClients(); // Refresh the list
                    setSelectedClients(new Set());
                }
            } catch (error) {
                setNotification({ show: true, message: 'An error occurred during batch deletion.', type: 'error' });
            }
        }
    };

    const handleFileUpload = (event) => {
        const file = event.target.files[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = async (e) => {
                const text = e.target.result;
                const lines = text.split('\n').filter(line => line.trim() !== '');
                const headers = lines[0].split(',').map(h => h.trim());
                const requiredHeaders = ['agency_name', 'client_name', 'delivery_address', 'email', 'client_phone', 'location_type'];
                if (!requiredHeaders.every(h => headers.includes(h))) {
                    setNotification({ show: true, message: `CSV must contain headers: ${requiredHeaders.join(', ')}`, type: 'error'});
                    return;
                }
                
                const clientsToUpload = lines.slice(1).map(line => {
                    const values = line.split(',').map(v => v.trim());
                    return headers.reduce((obj, header, index) => {
                        obj[header] = values[index] || '';
                        return obj;
                    }, {});
                });

                try {
                    const response = await api.batchUploadClients(clientsToUpload, ajaxUrl);
                    setNotification({ show: true, message: response.message || 'Upload status unknown.', type: response.success ? 'success' : 'error' });
                    if (response.success) {
                        fetchClients(); // Refresh list
                    }
                } catch (error) {
                    setNotification({ show: true, message: 'An error occurred during client upload.', type: 'error' });
                }
            };
            reader.readAsText(file);
        }
        event.target.value = null;
    };
    
    const baseButton = "flex items-center justify-center gap-2 px-4 py-2 font-semibold rounded-lg transition-colors";
    const solidButton = `${baseButton} text-white`;
    const outlineButton = `${baseButton} bg-transparent border hover:text-black`;

    return (
        <div className="bg-white p-4 sm:p-6 rounded-xl shadow-lg">
            <h2 className="text-2xl font-bold text-gray-800 mb-6">Client Management</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
                    <input
                        type="text"
                        placeholder="Search all clients..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="w-full p-3 pl-10 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-shadow"
                    />
                </div>
                <div className="flex flex-col sm:flex-row flex-wrap gap-3 justify-start md:justify-end">
                    <button onClick={handleBatchDelete} className={`${outlineButton} border-red-500 text-red-600 hover:bg-red-50`} disabled={selectedClients.size === 0}>
                        <Trash2 size={18} /> Delete Selected ({selectedClients.size})
                    </button>
                    <button onClick={() => fileInputRef.current.click()} className={`${solidButton} bg-green-600 hover:bg-green-700`}>
                        <Upload size={18} /> Upload CSV
                    </button>
                    <input type="file" ref={fileInputRef} onChange={handleFileUpload} accept=".csv" className="hidden" />
                </div>
            </div>
            <div className="overflow-x-auto">
                <table className="w-full text-sm text-left text-gray-500">
                    <thead className="text-xs text-gray-700 uppercase bg-gray-100">
                        <tr>
                            <th scope="col" className="p-4">
                                <input type="checkbox" onChange={handleSelectAllOnPage} checked={currentClients.length > 0 && currentClients.every(c => selectedClients.has(c.id))} className="w-4 h-4 text-blue-600 bg-gray-100 border-gray-300 rounded focus:ring-blue-500" />
                            </th>
                            <th scope="col" className="px-6 py-3">Agency Name</th>
                            <th scope="col" className="px-6 py-3">Client Name</th>
                            <th scope="col" className="px-6 py-3">Location Type</th>
                            <th scope="col" className="px-6 py-3">Delivery Address</th>
                            <th scope="col" className="px-6 py-3">Phone</th>
                            <th scope="col" className="px-6 py-3">Email</th>
                        </tr>
                    </thead>
                    <tbody>
                        {isLoading ? (
                            <tr><td colSpan="7" className="text-center p-8"><Loader2 className="animate-spin inline-block" /></td></tr>
                        ) : currentClients.map(client => (
                            <tr key={client.id} className="bg-white border-b hover:bg-gray-50">
                                <td className="w-4 p-4">
                                    <input type="checkbox" onChange={() => handleSelectClient(client.id)} checked={selectedClients.has(client.id)} className="w-4 h-4 text-blue-600 bg-gray-100 border-gray-300 rounded focus:ring-blue-500" />
                                </td>
                                <td className="px-6 py-4">{client.agency_name}</td>
                                <td className="px-6 py-4">{client.client_name}</td>
                                <td className="px-6 py-4">{client.location_type === 'Others' && client.location_other ? client.location_other : client.location_type}</td>
                                <td className="px-6 py-4 truncate max-w-sm" title={client.delivery_address}>{client.delivery_address}</td>
                                <td className="px-6 py-4">{client.client_phone}</td>
                                <td className="px-6 py-4">{client.email}</td>
                            </tr>
                        ))}
                         {currentClients.length === 0 && !isLoading && (
                            <tr>
                                <td colSpan="7" className="text-center py-10 text-gray-500">
                                    No clients found.
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
            <PaginationControls 
                currentPage={currentPage}
                totalPages={totalPages}
                onPageChange={setCurrentPage}
                itemsPerPage={itemsPerPage}
                onItemsPerPageChange={handleItemsPerPageChange}
                totalItems={filteredClients.length}
            />
        </div>
    );
};

/**
 * The main App component that ties everything together.
 */
const App = ({ ajaxUrl }) => {
  const [view, setView] = useState('order'); // 'order' or 'admin'
  const [clientInfo, setClientInfo] = useState({});
  const [selectedClientId, setSelectedClientId] = useState(null);
  const [productRows, setProductRows] = useState([]);
  const [generalNotes, setGeneralNotes] = useState('');
  const [notification, setNotification] = useState({ show: false, message: '', type: 'success' });

  useEffect(() => {
    if (productRows.length === 0) {
      setProductRows([{ id: Date.now(), selected: false, productName: '', sku: '', size: '', packaging: '', quantity: 1, note: '', productId: null, isVariable: false, sizes: [], packs: [], variations: null, sizeAttrKey: null, packAttrKey: null }]);
    }
  }, []);

  useEffect(() => {
    if (notification.show) {
      const timer = setTimeout(() => setNotification({ show: false, message: '', type: 'success' }), 3000);
      return () => clearTimeout(timer);
    }
  }, [notification]);

  const baseButton = "flex items-center justify-center gap-2 px-4 py-2 font-semibold rounded-lg transition-colors";
  const activeViewButton = `${baseButton} bg-blue-600 text-white`;
  const inactiveViewButton = `${baseButton} bg-gray-200 text-gray-700 hover:bg-gray-300`;

  return (
    <div className="bg-gray-50 min-h-screen font-sans">
      <div className="max-w-7xl mx-auto p-4 sm:p-6 lg:p-8">
        <header className="mb-10 text-center">
          <h1 className="text-4xl sm:text-5xl font-extrabold text-gray-800 tracking-tight">Tricore <span className="text-blue-600">B2B Order Portal</span></h1>
          <p className="mt-3 text-lg text-gray-500 max-w-2xl mx-auto">Efficiently manage orders, clients, and PDF generation.</p>
        </header>

        <div className="flex justify-center gap-4 mb-8">
            <button onClick={() => setView('order')} className={view === 'order' ? activeViewButton : inactiveViewButton}>
                <Plus size={18} /> Create Order
            </button>
            <button onClick={() => setView('admin')} className={view === 'admin' ? activeViewButton : inactiveViewButton}>
                <Users size={18} /> Manage Clients
            </button>
        </div>

        {notification.show && (
            <div className={`fixed top-5 right-5 p-4 rounded-xl shadow-lg text-white z-50 transition-transform transform-gpu animate-bounce-in-out ${notification.type === 'success' ? 'bg-green-500' : 'bg-red-500'}`}>
                {notification.message}
            </div>
        )}
        <main>
            {view === 'order' ? (
                <>
                    <ClientManager 
                        clientInfo={clientInfo} 
                        setClientInfo={setClientInfo} 
                        setNotification={setNotification} 
                        selectedClientId={selectedClientId} 
                        setSelectedClientId={setSelectedClientId} 
                        ajaxUrl={ajaxUrl} 
                    />
                    <ProductTable 
                        rows={productRows} 
                        setRows={setProductRows} 
                        clientInfo={clientInfo} 
                        setNotification={setNotification} 
                        generalNotes={generalNotes}
                        ajaxUrl={ajaxUrl}
                    />
                    <NotesSection notes={generalNotes} setNotes={setGeneralNotes} />
                </>
            ) : (
                <ClientAdminPage ajaxUrl={ajaxUrl} setNotification={setNotification} />
            )}
        </main>
        <footer className="text-center mt-12 text-sm text-gray-400"><p>&copy; {new Date().getFullYear()} Tricore Medical Supply. All Rights Reserved.</p></footer>
      </div>
    </div>
  );
};

export default App;

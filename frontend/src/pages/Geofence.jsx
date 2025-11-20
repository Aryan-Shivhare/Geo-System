import L from "leaflet";
import "leaflet/dist/leaflet.css";
import React, { useEffect, useRef, useState } from "react";
import {
  Circle,
  MapContainer,
  Marker,
  Popup,
  TileLayer,
  useMap,
  useMapEvents,
} from "react-leaflet";
import { useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { toast, ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import Sidebar from "../components/Sidebar";
import { useSidebar } from "../context/SidebarContext";

// 📍 Custom markers
const geoIcon = new L.Icon({
  iconUrl: "https://cdn-icons-png.flaticon.com/512/684/684908.png",
  iconSize: [28, 28],
  iconAnchor: [14, 28],
  popupAnchor: [0, -28],
});
const userIcon = new L.Icon({
  iconUrl: "https://cdn-icons-png.flaticon.com/512/64/64113.png",
  iconSize: [32, 32],
  iconAnchor: [16, 32],
  popupAnchor: [0, -32],
});
const markerIcon = new L.Icon({
  iconUrl: "https://cdn-icons-png.flaticon.com/512/684/684908.png",
  iconSize: [35, 35],
  iconAnchor: [17.5, 35],
  popupAnchor: [0, -35],
});

// Map click handler component
function MapClickHandler({ onClick, enabled }) {
  useMapEvents({
    click: (e) => {
      if (onClick && enabled) {
        onClick(e.latlng);
      }
    },
  });
  return null;
}

// Recenter map component
function RecenterMap({ location }) {
  const map = useMap();
  useEffect(() => {
    if (location) {
      map.setView([location.lat, location.lng], map.getZoom());
    }
  }, [location, map]);
  return null;
}

function Geofence() {
  const { isCollapsed } = useSidebar();
  const navigate = useNavigate();
  const { token, isAuthenticated } = useSelector((state) => state.auth);
  const mapRef = useRef(null);
  const [userLocation, setUserLocation] = useState({ lat: 26.2183, lng: 78.1828 });
  const [geofences, setGeofences] = useState([]);
  const [form, setForm] = useState({
    name: "",
    lat: "",
    lng: "",
    radius: "",
    duration: 6,
    temperature: "",
    condition: "",
  });
  const [loading, setLoading] = useState(false);
  const [fetchLoading, setFetchLoading] = useState(true);
  const [locationError, setLocationError] = useState(null);
  const [mapLayer, setMapLayer] = useState("street");
  const [clickToAddMode, setClickToAddMode] = useState(false);
  const [tempMarker, setTempMarker] = useState(null);
  const [previewRadius, setPreviewRadius] = useState(100);
  const [mapClickCount, setMapClickCount] = useState(0);

  // 🗺️ Map layer tiles configuration
  const mapLayers = {
    street: {
      name: "Street",
      url: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
      icon: "fa-road",
    },
    satellite: {
      name: "Satellite",
      url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
      icon: "fa-satellite",
    },
    terrain: {
      name: "Terrain",
      url: "https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png",
      icon: "fa-mountain",
    },
    dark: {
      name: "Dark",
      url: "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png",
      icon: "fa-moon",
    },
    security: {
      name: "Security",
      url: "https://{s}.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png",
      icon: "fa-shield-alt",
    },
  };

  // Check authentication
  useEffect(() => {
    if (!isAuthenticated) {
      toast.error("Please login to access this page");
      navigate("/login");
    }
  }, [isAuthenticated, navigate]);

  // 🧭 Fetch user location
  useEffect(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setUserLocation({
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
          });
          setLocationError(null);
          toast.success("📍 Location detected successfully");
        },
        (err) => {
          console.error("Geolocation error:", err);
          setLocationError(err.message);
          toast.warning("⚠️ Could not get your location. Using default.");
        }
      );
    } else {
      setLocationError("Geolocation not supported");
      toast.error("❌ Geolocation is not supported by this browser");
    }
  }, []);

  // 🔄 Load active geofences from backend
  const fetchActiveGeofences = async () => {
    if (!token) return;
    
    try {
      setFetchLoading(true);
      const res = await fetch("/api/geofence/active", {
        headers: { Authorization: `Bearer ${token}` },
      });
      
      if (!res.ok) {
        throw new Error(`HTTP error! status: ${res.status}`);
      }
      
      const data = await res.json();
      if (data.success && data.data) {
        setGeofences(Array.isArray(data.data) ? data.data : [data.data]);
      } else {
        setGeofences([]);
      }
    } catch (err) {
      console.error("Error fetching geofences:", err);
      toast.error("⚠️ Failed to fetch geofences");
      setGeofences([]);
    } finally {
      setFetchLoading(false);
    }
  };

  useEffect(() => {
    if (isAuthenticated && token) {
      fetchActiveGeofences();
    }
  }, [isAuthenticated, token]);

  // 📦 Create geofence
  const handleAddGeofence = async (e) => {
    e.preventDefault();
    setLoading(true);

    const latitude = parseFloat(form.lat);
    const longitude = parseFloat(form.lng);
    const radius = parseInt(form.radius, 10);
    const duration = parseInt(form.duration, 10);
    const temperature = parseFloat(form.temperature);

    // Validation
    if (!form.name || form.name.trim() === "") {
      toast.warning("⚠️ Please enter a geofence name");
      setLoading(false);
      return;
    }

    if (!latitude || !longitude || !radius) {
      toast.warning("⚠️ Please enter valid latitude, longitude, and radius");
      setLoading(false);
      return;
    }

    if (latitude < -90 || latitude > 90) {
      toast.warning("⚠️ Latitude must be between -90 and 90");
      setLoading(false);
      return;
    }

    if (longitude < -180 || longitude > 180) {
      toast.warning("⚠️ Longitude must be between -180 and 180");
      setLoading(false);
      return;
    }

    if (radius < 50 || radius > 5000) {
      toast.warning("⚠️ Radius must be between 50 and 5000 meters");
      setLoading(false);
      return;
    }

    if (![6, 12, 24].includes(duration)) {
      toast.warning("⚠️ Duration must be 6, 12, or 24 hours");
      setLoading(false);
      return;
    }

    try {
      const res = await fetch("/api/geofence/create", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name: form.name.trim(),
          latitude,
          longitude,
          radius,
          duration,
          weatherConditions: {
            temperature: temperature || 25,
            condition: form.condition || "Clear",
          },
        }),
      });

      const data = await res.json();
      if (data.success) {
        toast.success("✅ Geofence created successfully!");
        fetchActiveGeofences();
        setForm({
          name: "",
          lat: "",
          lng: "",
          radius: "",
          duration: 6,
          temperature: "",
          condition: "",
        });
      } else {
        toast.error(data.message || "❌ Failed to create geofence");
      }
    } catch (err) {
      console.error("Error creating geofence:", err);
      toast.error("⚠️ Network error. Please try again");
    } finally {
      setLoading(false);
    }
  };

  // ❌ Delete geofence
  const deleteGeofence = async (id) => {
    if (!window.confirm("Are you sure you want to delete this geofence?")) return;
    
    try {
      const res = await fetch(`/api/geofence/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) {
        toast.success("🗑️ Geofence deleted successfully");
        fetchActiveGeofences();
      } else {
        toast.error(data.message || "❌ Failed to delete geofence");
      }
    } catch (err) {
      console.error("Error deleting geofence:", err);
      toast.error("⚠️ Network error while deleting");
    }
  };

  // Use current location
  const useCurrentLocation = () => {
    if (userLocation && userLocation.lat && userLocation.lng) {
      setForm({
        ...form,
        lat: userLocation.lat.toFixed(6),
        lng: userLocation.lng.toFixed(6),
      });
      setTempMarker({ lat: userLocation.lat, lng: userLocation.lng });
      toast.info("📍 Current location set");
    } else {
      toast.error("❌ Location not available");
    }
  };

  // 🗺️ Handle map click to add location
  const handleMapClick = (latlng) => {
    if (clickToAddMode) {
      setForm({
        ...form,
        lat: latlng.lat.toFixed(6),
        lng: latlng.lng.toFixed(6),
      });
      setTempMarker({ lat: latlng.lat, lng: latlng.lng });
      setMapClickCount(mapClickCount + 1);
      toast.success(`📍 Location selected: ${latlng.lat.toFixed(4)}, ${latlng.lng.toFixed(4)}`);
    }
  };

  // Toggle click-to-add mode
  const toggleClickToAdd = () => {
    setClickToAddMode(!clickToAddMode);
    if (!clickToAddMode) {
      toast.info("🗺️ Click on map to select location");
    } else {
      toast.info("🚫 Click-to-add mode disabled");
    }
  };

  // Update preview radius
  useEffect(() => {
    if (form.radius) {
      setPreviewRadius(Number(form.radius));
    }
  }, [form.radius]);

  // Clear temp marker when form is reset
  const clearTempMarker = () => {
    setTempMarker(null);
    setClickToAddMode(false);
  };

  // 🛰️ Check location
  const checkLocation = async () => {
    try {
      const res = await fetch("/api/geofence/check-location", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          latitude: userLocation.lat,
          longitude: userLocation.lng,
        }),
      });
      const data = await res.json();
      if (data.success && data.data.isInside) {
        alert(`🚨 You are inside the geofence: ${data.data.geofence.name}`);
      } else {
        alert("✅ You are outside any geofence.");
      }
    } catch (err) {
      console.error("Error checking location:", err);
    }
  };

  // 🚨 Trigger panic button
  const triggerPanic = async () => {
    try {
      const res = await fetch("/api/geofence/panic", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          latitude: userLocation.lat,
          longitude: userLocation.lng,
        }),
      });
      const data = await res.json();
      if (data.success) {
        alert("🚨 Panic alert sent to trusted contacts!");
      } else {
        alert("❌ Failed to trigger panic alert.");
      }
    } catch (err) {
      console.error("Error triggering panic alert:", err);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-purple-900 to-violet-900 flex">
      <ToastContainer position="top-right" autoClose={3000} />
      
      {/* Font Awesome */}
      <link
        rel="stylesheet"
        href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css"
      />

      <Sidebar />

      <main className={`flex-1 p-6 overflow-y-auto transition-all duration-300 ${isCollapsed ? 'ml-20' : 'ml-64'}`}>
        {/* Header Section */}
        <div className="mb-8">
          <div className="flex items-center justify-between flex-wrap gap-4">
            <div>
              <h1 className="text-4xl font-bold text-white mb-2 flex items-center">
                <i className="fas fa-draw-polygon mr-4 text-purple-400"></i>
                Manage Geofences
              </h1>
              <p className="text-purple-200 text-sm">
                Create and manage virtual boundaries with real-time monitoring
              </p>
            </div>

            <div className="flex items-center gap-2 px-4 py-2 bg-white/10 backdrop-blur-xl border border-white/20 rounded-xl">
              <i className="fas fa-map-marker-alt text-green-400"></i>
              <span className="text-white text-sm font-medium">Active Zones: {geofences.filter(g => g.isActive).length}</span>
            </div>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <div className="bg-white/10 backdrop-blur-xl rounded-2xl p-6 border border-white/20 hover:border-purple-400/50 transition-all duration-300 hover:shadow-xl hover:shadow-purple-500/20">
            <div className="flex items-center justify-between mb-4">
              <div className="w-12 h-12 bg-gradient-to-br from-purple-500 to-blue-600 rounded-xl flex items-center justify-center">
                <i className="fas fa-map-marked-alt text-white text-xl"></i>
              </div>
            </div>
            <div className="text-3xl font-bold text-white mb-1">{geofences.length}</div>
            <div className="text-purple-200 text-sm">Total Geofences</div>
          </div>

          <div className="bg-white/10 backdrop-blur-xl rounded-2xl p-6 border border-white/20 hover:border-green-400/50 transition-all duration-300 hover:shadow-xl hover:shadow-green-500/20">
            <div className="flex items-center justify-between mb-4">
              <div className="w-12 h-12 bg-gradient-to-br from-green-500 to-emerald-600 rounded-xl flex items-center justify-center">
                <i className="fas fa-shield-alt text-white text-xl"></i>
              </div>
            </div>
            <div className="text-3xl font-bold text-white mb-1">{geofences.filter(g => g.isActive).length}</div>
            <div className="text-purple-200 text-sm">Active Zones</div>
          </div>

          <div className="bg-white/10 backdrop-blur-xl rounded-2xl p-6 border border-white/20 hover:border-red-400/50 transition-all duration-300 hover:shadow-xl hover:shadow-red-500/20">
            <div className="flex items-center justify-between mb-4">
              <div className="w-12 h-12 bg-gradient-to-br from-red-500 to-pink-600 rounded-xl flex items-center justify-center">
                <i className="fas fa-ban text-white text-xl"></i>
              </div>
            </div>
            <div className="text-3xl font-bold text-white mb-1">{geofences.filter(g => !g.isActive).length}</div>
            <div className="text-purple-200 text-sm">Inactive Zones</div>
          </div>
        </div>

        {/* Create Geofence Form */}
        <div className="bg-white/10 backdrop-blur-xl rounded-2xl border border-white/20 overflow-hidden hover:shadow-xl hover:shadow-purple-500/20 transition-all duration-300 mb-8">
          <div className="p-6 border-b border-white/20">
            <h2 className="text-2xl font-bold text-white flex items-center">
              <i className="fas fa-plus-circle mr-3 text-purple-400"></i>
              Create New Geofence
            </h2>
          </div>
          
          <div className="p-6">
            <form onSubmit={handleAddGeofence} className="space-y-6">
              {/* Row 1: Name, Lat, Lng, Radius */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-purple-100 block">
                    <i className="fas fa-tag mr-2 text-purple-300"></i>
                    Geofence Name *
                  </label>
                  <input
                    type="text"
                    placeholder="e.g., Home, Office"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    required
                    className="w-full px-4 py-3 bg-white/5 border-2 border-white/20 rounded-xl text-white placeholder-purple-300/50 focus:outline-none focus:border-purple-400 focus:ring-2 focus:ring-purple-500/20 transition-all"
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-semibold text-purple-100 block">
                    <i className="fas fa-map-pin mr-2 text-purple-300"></i>
                    Latitude *
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      step="any"
                      placeholder="26.2183"
                      value={form.lat}
                      onChange={(e) => setForm({ ...form, lat: e.target.value })}
                      required
                      className="flex-1 px-4 py-3 bg-white/5 border-2 border-white/20 rounded-xl text-white placeholder-purple-300/50 focus:outline-none focus:border-purple-400 focus:ring-2 focus:ring-purple-500/20 transition-all"
                    />
                    <button
                      type="button"
                      onClick={useCurrentLocation}
                      className="px-4 py-3 bg-blue-500/20 border-2 border-blue-400/30 text-blue-300 rounded-xl hover:bg-blue-500/30 hover:border-blue-400/50 transition-all"
                      title="Use current location"
                    >
                      <i className="fas fa-crosshairs"></i>
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-semibold text-purple-100 block">
                    <i className="fas fa-map-marker-alt mr-2 text-purple-300"></i>
                    Longitude *
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      step="any"
                      placeholder="78.1828"
                      value={form.lng}
                      onChange={(e) => setForm({ ...form, lng: e.target.value })}
                      required
                      className="flex-1 px-4 py-3 bg-white/5 border-2 border-white/20 rounded-xl text-white placeholder-purple-300/50 focus:outline-none focus:border-purple-400 focus:ring-2 focus:ring-purple-500/20 transition-all"
                    />
                    {tempMarker && (
                      <button
                        type="button"
                        onClick={clearTempMarker}
                        className="px-4 py-3 bg-red-500/20 border-2 border-red-400/30 text-red-300 rounded-xl hover:bg-red-500/30 hover:border-red-400/50 transition-all"
                        title="Clear selected location"
                      >
                        <i className="fas fa-times"></i>
                      </button>
                    )}
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-semibold text-purple-100 block">
                    <i className="fas fa-ruler-combined mr-2 text-purple-300"></i>
                    Radius (m) *
                  </label>
                  <input
                    type="number"
                    placeholder="500"
                    min="50"
                    max="5000"
                    value={form.radius}
                    onChange={(e) => setForm({ ...form, radius: e.target.value })}
                    required
                    className="w-full px-4 py-3 bg-white/5 border-2 border-white/20 rounded-xl text-white placeholder-purple-300/50 focus:outline-none focus:border-purple-400 focus:ring-2 focus:ring-purple-500/20 transition-all"
                  />
                </div>
              </div>

              {/* Use Current Location Button */}
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={useCurrentLocation}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-xl transition-all duration-300 flex items-center gap-2"
                >
                  <i className="fas fa-crosshairs"></i>
                  Use My Current Location
                </button>
              </div>

              {/* Row 2: Duration, Temperature, Weather Condition */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-purple-100 block">
                    <i className="fas fa-clock mr-2 text-purple-300"></i>
                    Duration
                  </label>
                  <select
                    value={form.duration}
                    onChange={(e) => setForm({ ...form, duration: e.target.value })}
                    className="w-full px-4 py-3 bg-white/5 border-2 border-white/20 rounded-xl text-white focus:outline-none focus:border-purple-400 focus:ring-2 focus:ring-purple-500/20 transition-all appearance-none cursor-pointer"
                  >
                    <option value="6" className="bg-gray-900">6 hours</option>
                    <option value="12" className="bg-gray-900">12 hours</option>
                    <option value="24" className="bg-gray-900">24 hours</option>
                  </select>
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-semibold text-purple-100 block">
                    <i className="fas fa-temperature-high mr-2 text-purple-300"></i>
                    Temperature (°C)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    placeholder="25.5"
                    value={form.temperature}
                    onChange={(e) => setForm({ ...form, temperature: e.target.value })}
                    className="w-full px-4 py-3 bg-white/5 border-2 border-white/20 rounded-xl text-white placeholder-purple-300/50 focus:outline-none focus:border-purple-400 focus:ring-2 focus:ring-purple-500/20 transition-all"
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-semibold text-purple-100 block">
                    <i className="fas fa-cloud-sun mr-2 text-purple-300"></i>
                    Weather Condition
                  </label>
                  <input
                    type="text"
                    placeholder="e.g., Sunny, Rainy"
                    value={form.condition}
                    onChange={(e) => setForm({ ...form, condition: e.target.value })}
                    className="w-full px-4 py-3 bg-white/5 border-2 border-white/20 rounded-xl text-white placeholder-purple-300/50 focus:outline-none focus:border-purple-400 focus:ring-2 focus:ring-purple-500/20 transition-all"
                  />
                </div>
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={loading}
                className="w-full py-4 px-6 bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 text-white font-bold rounded-xl shadow-lg hover:shadow-2xl hover:shadow-purple-500/50 transition-all duration-300 transform hover:scale-[1.02] disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? (
                  <>
                    <i className="fas fa-spinner fa-spin mr-2"></i>
                    Creating Geofence...
                  </>
                ) : (
                  <>
                    <i className="fas fa-plus mr-2"></i>
                    Create Geofence
                  </>
                )}
              </button>
            </form>
          </div>
        </div>

        {/* Map & Actions Section */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
          {/* Map */}
          <div className="lg:col-span-2 bg-white/10 backdrop-blur-xl rounded-2xl border border-white/20 overflow-hidden hover:shadow-xl hover:shadow-purple-500/20 transition-all duration-300">
            <div className="p-6 border-b border-white/20">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-2xl font-bold text-white flex items-center">
                  <i className="fas fa-globe mr-3 text-purple-400"></i>
                  Interactive Map View
                </h2>
                
                {/* Click-to-Add Toggle */}
                <button
                  onClick={toggleClickToAdd}
                  className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-all duration-300 ${
                    clickToAddMode
                      ? 'bg-gradient-to-r from-green-600 to-emerald-600 text-white shadow-lg shadow-green-500/50 animate-pulse'
                      : 'bg-white/10 text-purple-200 hover:bg-white/20 hover:text-white'
                  }`}
                >
                  <i className={`fas ${clickToAddMode ? 'fa-map-pin' : 'fa-hand-pointer'}`}></i>
                  <span>{clickToAddMode ? 'Click on Map' : 'Enable Click Mode'}</span>
                </button>
              </div>
              
              {/* Status Indicator */}
              {clickToAddMode && (
                <div className="mb-4 p-3 bg-green-500/20 border border-green-400/30 rounded-lg flex items-center gap-2 text-green-300">
                  <i className="fas fa-info-circle"></i>
                  <span className="text-sm font-medium">Click anywhere on the map to set geofence location</span>
                </div>
              )}
              
              {/* Map Stats */}
              <div className="flex flex-wrap gap-4 mb-4 text-sm">
                <span className="flex items-center text-purple-300">
                  <i className="fas fa-draw-polygon mr-2"></i>
                  Active Geofences: <strong className="ml-1">{geofences.filter(g => g.isActive).length}</strong>
                </span>
                <span className="flex items-center text-blue-300">
                  <i className="fas fa-map-marked-alt mr-2"></i>
                  Total Zones: <strong className="ml-1">{geofences.length}</strong>
                </span>
                {tempMarker && (
                  <span className="flex items-center text-yellow-300">
                    <i className="fas fa-crosshairs mr-2"></i>
                    Selected: <strong className="ml-1">{tempMarker.lat.toFixed(4)}, {tempMarker.lng.toFixed(4)}</strong>
                  </span>
                )}
              </div>
              
              {/* Map Layer Selector */}
              <div className="flex flex-wrap gap-2">
                {Object.entries(mapLayers).map(([key, layer]) => (
                  <button
                    key={key}
                    onClick={() => setMapLayer(key)}
                    className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium transition-all duration-300 ${
                      mapLayer === key
                        ? 'bg-gradient-to-r from-purple-600 to-blue-600 text-white shadow-lg'
                        : 'bg-white/10 text-purple-200 hover:bg-white/20 hover:text-white'
                    }`}
                  >
                    <i className={`fas ${layer.icon}`}></i>
                    <span>{layer.name}</span>
                  </button>
                ))}
              </div>
            </div>
            
            <div className="relative h-[500px] rounded-b-2xl overflow-hidden">
              {/* Map cursor indicator */}
              {clickToAddMode && (
                <div className="absolute top-4 left-1/2 -translate-x-1/2 z-[1000] bg-green-500 text-white px-4 py-2 rounded-full shadow-lg font-semibold text-sm animate-bounce">
                  🎯 Click to Select Location
                </div>
              )}
              
              <MapContainer
                ref={mapRef}
                center={[userLocation.lat, userLocation.lng]}
                zoom={13}
                style={{ height: "100%", width: "100%", cursor: clickToAddMode ? 'crosshair' : 'grab' }}
                zoomControl={true}
              >
                <TileLayer 
                  url={mapLayers[mapLayer].url}
                  key={mapLayer}
                />
                <RecenterMap location={userLocation} />
                <MapClickHandler onClick={handleMapClick} enabled={clickToAddMode} />

                {/* User Location Marker */}
                <Marker position={[userLocation.lat, userLocation.lng]} icon={userIcon}>
                  <Popup>
                    <div className="text-gray-900 min-w-[150px]">
                      <b className="text-lg">📍 Your Location</b>
                      <br />
                      <span className="text-sm">
                        Lat: {userLocation.lat.toFixed(6)}
                        <br />
                        Lng: {userLocation.lng.toFixed(6)}
                      </span>
                    </div>
                  </Popup>
                </Marker>

                {/* Temporary Marker for Selected Location */}
                {tempMarker && (
                  <>
                    <Marker 
                      position={[tempMarker.lat, tempMarker.lng]} 
                      icon={markerIcon}
                    >
                      <Popup>
                        <div className="text-gray-900 min-w-[200px]">
                          <b className="text-lg">📌 Selected Location</b>
                          <br />
                          <span className="text-sm">
                            Lat: {tempMarker.lat.toFixed(6)}
                            <br />
                            Lng: {tempMarker.lng.toFixed(6)}
                          </span>
                          <br />
                          <span className="text-xs text-green-600 font-semibold">
                            ✅ Ready to create geofence
                          </span>
                        </div>
                      </Popup>
                    </Marker>
                    {/* Preview Circle */}
                    {previewRadius > 0 && (
                      <Circle
                        center={[tempMarker.lat, tempMarker.lng]}
                        radius={previewRadius}
                        pathOptions={{
                          color: "#fbbf24",
                          fillColor: "rgba(251, 191, 36, 0.2)",
                          fillOpacity: 0.4,
                          weight: 2,
                          dashArray: "5, 10",
                        }}
                      />
                    )}
                  </>
                )}

                {/* Existing Geofences */}
                {geofences.map((geo) => (
                  <React.Fragment key={geo._id}>
                    <Marker position={[geo.latitude, geo.longitude]} icon={geoIcon}>
                      <Popup>
                        <div className="text-gray-900 min-w-[200px]">
                          <b className="text-lg">{geo.name}</b>
                          <br />
                          <div className="mt-2 space-y-1 text-sm">
                            <div>📏 Radius: <strong>{geo.radius}m</strong></div>
                            <div>⏱️ Duration: <strong>{geo.duration}h</strong></div>
                            <div>📍 Location: <span className="text-xs">{geo.latitude.toFixed(4)}, {geo.longitude.toFixed(4)}</span></div>
                            {geo.temperature && (
                              <div>🌡️ Temperature: <strong>{geo.temperature}°C</strong></div>
                            )}
                            {geo.condition && (
                              <div>☁️ Weather: <strong className="capitalize">{geo.condition}</strong></div>
                            )}
                            <div>
                              Status: <span className={geo.isActive ? "text-green-600 font-semibold" : "text-red-600 font-semibold"}>
                                {geo.isActive ? "🟢 Active" : "🔴 Inactive"}
                              </span>
                            </div>
                          </div>
                        </div>
                      </Popup>
                    </Marker>
                    <Circle
                      center={[geo.latitude, geo.longitude]}
                      radius={geo.radius}
                      pathOptions={{
                        color: geo.isActive ? "#10b981" : "#ef4444",
                        fillColor: geo.isActive
                          ? "rgba(16, 185, 129, 0.2)"
                          : "rgba(239, 68, 68, 0.2)",
                        fillOpacity: 0.4,
                        weight: 3,
                      }}
                    />
                  </React.Fragment>
                ))}
              </MapContainer>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="space-y-4">
            <div className="bg-white/10 backdrop-blur-xl rounded-2xl p-6 border border-white/20">
              <h3 className="text-xl font-bold text-white mb-4 flex items-center">
                <i className="fas fa-tools mr-3 text-purple-400"></i>
                Quick Actions
              </h3>
              <div className="space-y-3">
                <button
                  onClick={checkLocation}
                  className="w-full py-3 px-4 bg-blue-500/20 border-2 border-blue-400/30 text-blue-300 rounded-xl hover:bg-blue-500/30 hover:border-blue-400/50 transition-all duration-200 font-semibold flex items-center justify-center"
                >
                  <i className="fas fa-crosshairs mr-2"></i>
                  Check My Location
                </button>
                
                <button
                  onClick={triggerPanic}
                  className="w-full py-3 px-4 bg-red-500/20 border-2 border-red-400/30 text-red-300 rounded-xl hover:bg-red-500/30 hover:border-red-400/50 transition-all duration-200 font-semibold flex items-center justify-center"
                >
                  <i className="fas fa-exclamation-triangle mr-2"></i>
                  🚨 Panic Alert
                </button>

                <button
                  onClick={fetchActiveGeofences}
                  className="w-full py-3 px-4 bg-green-500/20 border-2 border-green-400/30 text-green-300 rounded-xl hover:bg-green-500/30 hover:border-green-400/50 transition-all duration-200 font-semibold flex items-center justify-center"
                >
                  <i className="fas fa-sync-alt mr-2"></i>
                  Refresh Geofences
                </button>
              </div>
            </div>

            <div className="bg-white/10 backdrop-blur-xl rounded-2xl p-6 border border-white/20">
              <h3 className="text-xl font-bold text-white mb-4 flex items-center">
                <i className="fas fa-info-circle mr-3 text-purple-400"></i>
                Map Legend
              </h3>
              <div className="space-y-3 text-sm">
                <div className="flex items-center gap-3">
                  <div className="w-4 h-4 bg-green-500 rounded-full"></div>
                  <span className="text-purple-200">Active Geofence</span>
                </div>
                <div className="flex items-center gap-3">
                  <div className="w-4 h-4 bg-red-500 rounded-full"></div>
                  <span className="text-purple-200">Inactive Geofence</span>
                </div>
                <div className="flex items-center gap-3">
                  <div className="w-4 h-4 bg-blue-500 rounded-full"></div>
                  <span className="text-purple-200">Your Position</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Geofences List */}
        <div className="bg-white/10 backdrop-blur-xl rounded-2xl border border-white/20 overflow-hidden hover:shadow-xl hover:shadow-purple-500/20 transition-all duration-300">
          <div className="p-6 border-b border-white/20">
            <h2 className="text-2xl font-bold text-white flex items-center">
              <i className="fas fa-list mr-3 text-purple-400"></i>
              Active Geofences
            </h2>
          </div>
          
          {geofences.length === 0 ? (
            <div className="p-12 text-center">
              <i className="fas fa-map-marked-alt text-6xl text-purple-300/30 mb-4"></i>
              <p className="text-white text-xl mb-2">No geofences created yet</p>
              <p className="text-purple-300 text-sm">Create your first geofence using the form above</p>
            </div>
          ) : (
            <div className="p-6">
              <div className="space-y-4">
                {geofences.map((geo) => (
                  <div
                    key={geo._id}
                    className="bg-white/5 backdrop-blur-sm rounded-xl p-6 border border-white/10 hover:border-purple-400/50 transition-all duration-300"
                  >
                    <div className="flex items-start justify-between flex-wrap gap-4">
                      <div className="flex-1">
                        <div className="flex items-center gap-3 mb-3">
                          <div className={`w-12 h-12 ${geo.isActive ? "bg-green-500/20" : "bg-red-500/20"} rounded-xl flex items-center justify-center`}>
                            <i className={`fas fa-circle ${geo.isActive ? "text-green-400" : "text-red-400"}`}></i>
                          </div>
                          <div>
                            <h3 className="text-white text-xl font-semibold">{geo.name}</h3>
                            <span className={`text-xs px-2 py-1 rounded-full ${geo.isActive ? "bg-green-500/20 text-green-300" : "bg-red-500/20 text-red-300"}`}>
                              {geo.isActive ? "Active" : "Inactive"}
                            </span>
                          </div>
                        </div>
                        
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                          <div>
                            <p className="text-purple-300 mb-1"><i className="fas fa-map-pin mr-2"></i>Coordinates</p>
                            <p className="text-white font-semibold">{geo.latitude.toFixed(4)}, {geo.longitude.toFixed(4)}</p>
                          </div>
                          <div>
                            <p className="text-purple-300 mb-1"><i className="fas fa-ruler-combined mr-2"></i>Radius</p>
                            <p className="text-white font-semibold">{geo.radius} meters</p>
                          </div>
                          <div>
                            <p className="text-purple-300 mb-1"><i className="fas fa-clock mr-2"></i>Duration</p>
                            <p className="text-white font-semibold">{geo.duration} hours</p>
                          </div>
                          <div>
                            <p className="text-purple-300 mb-1"><i className="fas fa-calendar-times mr-2"></i>Expires At</p>
                            <p className="text-white font-semibold">{new Date(geo.expiresAt).toLocaleDateString()}</p>
                          </div>
                          {geo.temperature && (
                            <div>
                              <p className="text-purple-300 mb-1"><i className="fas fa-temperature-high mr-2"></i>Temperature</p>
                              <p className="text-white font-semibold">{geo.temperature}°C</p>
                            </div>
                          )}
                          {geo.condition && (
                            <div>
                              <p className="text-purple-300 mb-1"><i className="fas fa-cloud-sun mr-2"></i>Weather</p>
                              <p className="text-white font-semibold capitalize">{geo.condition}</p>
                            </div>
                          )}
                        </div>
                      </div>

                      <button
                        onClick={() => deleteGeofence(geo._id)}
                        className="px-4 py-2 bg-red-500/20 border border-red-400/30 text-red-300 rounded-lg hover:bg-red-500/30 transition-all duration-200 font-medium"
                      >
                        <i className="fas fa-trash mr-2"></i>
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

export default Geofence;

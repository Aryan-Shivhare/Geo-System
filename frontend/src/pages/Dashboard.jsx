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
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import Sidebar from "../components/Sidebar";
import { useSidebar } from "../context/SidebarContext"; // Import the context
import { updateProfile } from "../redux/slices/authSlice";

// Custom User Icon
const userIcon = new L.Icon({
  iconUrl: "https://cdn-icons-png.flaticon.com/512/149/149071.png",
  iconSize: [40, 40],
  iconAnchor: [20, 40],
  popupAnchor: [0, -40],
});

// Custom Geofence Center Icon
const geofenceIcon = new L.Icon({
  iconUrl: "https://cdn-icons-png.flaticon.com/512/684/684908.png",
  iconSize: [30, 30],
  iconAnchor: [15, 30],
  popupAnchor: [0, -30],
});

// Recenter map on user movement
function RecenterMap({ location }) {
  const map = useMap();
  useEffect(() => {
    if (location) map.setView([location.lat, location.lng], 15);
  }, [location, map]);
  return null;
}

// Map click handler component
function MapClickHandler({ onMapClick }) {
  useMapEvents({
    click: (e) => {
      if (onMapClick) {
        onMapClick(e.latlng);
      }
    },
  });
  return null;
}

function Dashboard() {
  const { isCollapsed } = useSidebar(); // Get collapse state
  const dispatch = useDispatch();
  const mapRef = useRef(null);
  const [userLocation, setUserLocation] = useState({
    lat: 28.6139,
    lng: 77.209,
  });
  const [geofences, setGeofences] = useState([]);
  const [alertCount, setAlertCount] = useState(0);
  const [activityFeed, setActivityFeed] = useState([]);
  const [loading, setLoading] = useState(true);
  const [userDataLoading, setUserDataLoading] = useState(true);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [isInsideGeofence, setIsInsideGeofence] = useState(false);
  const [nearestGeofence, setNearestGeofence] = useState(null);
  const [mapClickLocation, setMapClickLocation] = useState(null);
  const [locationAccuracy, setLocationAccuracy] = useState(null);
  const [mapLayer, setMapLayer] = useState("street"); // street, satellite, terrain, dark
  const { user, token, isAuthenticated } = useSelector((state) => state.auth);
  const navigate = useNavigate();

  useEffect(() => {
    if (!isAuthenticated) {
      navigate("/login");
    }
  }, [isAuthenticated, navigate]);

  // 🔄 Fetch user profile details
  const fetchUserProfile = async () => {
    try {
      setUserDataLoading(true);
      const res = await fetch("/api/users/profile", {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();

      if (data.success && data.data) {
        // Update Redux store with latest user data
        dispatch(updateProfile(data.data));
        console.log("User profile fetched:", data.data);
      }
    } catch (err) {
      console.error("Error fetching user profile:", err);
    } finally {
      setUserDataLoading(false);
    }
  };

  // Update time every second
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // 🛰️ Track live user location with enhanced accuracy
  useEffect(() => {
    if (navigator.geolocation) {
      const watchId = navigator.geolocation.watchPosition(
        (pos) => {
          setUserLocation({
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
          });
          setLocationAccuracy(pos.coords.accuracy);
        },
        (err) => console.error("Geolocation error:", err),
        { enableHighAccuracy: true, maximumAge: 0, timeout: 5000 }
      );
      return () => navigator.geolocation.clearWatch(watchId);
    } else {
      alert("Geolocation is not supported by this browser.");
    }
  }, []);

  // 🔍 Calculate distance between two points (Haversine formula)
  const calculateDistance = (lat1, lon1, lat2, lon2) => {
    const R = 6371e3; // Earth radius in meters
    const φ1 = (lat1 * Math.PI) / 180;
    const φ2 = (lat2 * Math.PI) / 180;
    const Δφ = ((lat2 - lat1) * Math.PI) / 180;
    const Δλ = ((lon2 - lon1) * Math.PI) / 180;

    const a =
      Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
      Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    return R * c; // Distance in meters
  };

  // 🎯 Check if user is inside any geofence
  useEffect(() => {
    if (geofences.length > 0 && userLocation) {
      let inside = false;
      let nearest = null;
      let minDistance = Infinity;

      geofences.forEach((geo) => {
        const distance = calculateDistance(
          userLocation.lat,
          userLocation.lng,
          geo.latitude,
          geo.longitude
        );

        // Find nearest geofence
        if (distance < minDistance) {
          minDistance = distance;
          nearest = { ...geo, distance: Math.round(distance) };
        }

        // Check if inside geofence
        if (distance <= geo.radius && geo.isActive) {
          inside = true;
        }
      });

      setIsInsideGeofence(inside);
      setNearestGeofence(nearest);
    }
  }, [userLocation, geofences]);

  // 🗺️ Handle map clicks
  const handleMapClick = (latlng) => {
    setMapClickLocation({
      lat: latlng.lat,
      lng: latlng.lng,
    });
    console.log("Map clicked at:", latlng);
  };

  // 🗺️ Map layer tiles configuration
  const mapLayers = {
    street: {
      name: "Street Map",
      url: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      icon: "fa-road",
    },
    satellite: {
      name: "Satellite View",
      url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
      attribution: '&copy; <a href="https://www.esri.com/">Esri</a>',
      icon: "fa-satellite",
    },
    terrain: {
      name: "Terrain Map",
      url: "https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png",
      attribution: '&copy; <a href="https://opentopomap.org">OpenTopoMap</a>',
      icon: "fa-mountain",
    },
    dark: {
      name: "Dark Mode",
      url: "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png",
      attribution: '&copy; <a href="https://carto.com/">CARTO</a>',
      icon: "fa-moon",
    },
    security: {
      name: "Security View",
      url: "https://{s}.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png",
      attribution: '&copy; <a href="https://www.openstreetmap.org/">OpenStreetMap</a> HOT',
      icon: "fa-shield-alt",
    },
  };

  // 🔄 Fetch active geofence(s)
  const fetchGeofences = async () => {
    try {
      const res = await fetch("/api/geofence/active", {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();

      if (data.success && data.data) {
        const fenceArray = Array.isArray(data.data) ? data.data : [data.data];
        setGeofences(fenceArray);
      } else {
        setGeofences([]);
      }
    } catch (err) {
      console.error("Error fetching geofences:", err);
    }
  };

  // 🚨 Fetch recent alerts
  const fetchAlertsSummary = async () => {
    try {
      const res = await fetch("/api/alerts?page=1&limit=5", {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) {
        setAlertCount(data.data.length);
        setActivityFeed(data.data);
      }
    } catch (err) {
      console.error("Error fetching alerts:", err);
    }
  };

  // Initial load and auto-refresh
  useEffect(() => {
    const loadDashboard = async () => {
      setLoading(true);
      await Promise.all([
        fetchUserProfile(),
        fetchGeofences(),
        fetchAlertsSummary(),
      ]);
      setLoading(false);
    };
    
    if (isAuthenticated && token) {
      loadDashboard();

      // Refresh data every 30 seconds
      const interval = setInterval(loadDashboard, 30000);
      return () => clearInterval(interval);
    }
  }, [isAuthenticated, token]);

  // 🚨 Panic button API
  const handlePanic = async () => {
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
        fetchAlertsSummary();
      } else {
        alert("❌ Failed to send panic alert");
      }
    } catch (err) {
      console.error("Error triggering panic alert:", err);
      alert("⚠️ Panic alert failed due to network error.");
    }
  };

  const getAlertIcon = (type) => {
    switch (type) {
      case "ENTRY":
        return "fa-door-open";
      case "EXIT":
        return "fa-door-closed";
      case "BREACH":
        return "fa-exclamation-triangle";
      case "PANIC":
        return "fa-bell";
      default:
        return "fa-info-circle";
    }
  };

  const getAlertColor = (type) => {
    switch (type) {
      case "ENTRY":
        return "text-green-400";
      case "EXIT":
        return "text-blue-400";
      case "BREACH":
        return "text-red-400";
      case "PANIC":
        return "text-yellow-400";
      default:
        return "text-purple-400";
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-purple-900 to-violet-900 flex">
      {/* Font Awesome */}
      <link
        rel="stylesheet"
        href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css"
      />

      <Sidebar />

      {/* Main content with dynamic left margin based on sidebar state */}
      <main className={`flex-1 p-6 overflow-y-auto transition-all duration-300 ${isCollapsed ? 'ml-20' : 'ml-64'}`}>
        {/* Header Section */}
        <div className="mb-8">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-4xl font-bold text-white mb-2 flex items-center">
                <i className="fas fa-th-large mr-4 text-purple-400"></i>
                Welcome back, {userDataLoading ? (
                  <i className="fas fa-spinner fa-spin ml-2 text-purple-400"></i>
                ) : (
                  user?.name || 'User'
                )}!
              </h1>
              <p className="text-purple-200 text-sm">
                Real-time monitoring and security management
              </p>
              {!userDataLoading && user && (
                <div className="mt-2 flex items-center gap-4 text-sm">
                  <span className="text-purple-300 flex items-center">
                    <i className="fas fa-envelope mr-2"></i>
                    {user.email}
                  </span>
                  <span className="text-purple-300 flex items-center">
                    <i className="fas fa-phone mr-2"></i>
                    {user.mobile}
                  </span>
                  <span className={`px-3 py-1 rounded-full text-xs font-semibold ${
                    user.isVerified 
                      ? 'bg-green-500/20 text-green-400' 
                      : 'bg-yellow-500/20 text-yellow-400'
                  }`}>
                    <i className={`fas ${user.isVerified ? 'fa-check-circle' : 'fa-exclamation-circle'} mr-1`}></i>
                    {user.isVerified ? 'Verified' : 'Unverified'}
                  </span>
                </div>
              )}
            </div>
            <div className="text-right">
              <div className="text-white text-2xl font-semibold">
                {currentTime.toLocaleTimeString()}
              </div>
              <div className="text-purple-200 text-sm">
                {currentTime.toLocaleDateString("en-US", {
                  weekday: "long",
                  year: "numeric",
                  month: "long",
                  day: "numeric",
                })}
              </div>
            </div>
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center h-96">
            <div className="text-center">
              <i className="fas fa-spinner fa-spin text-6xl text-purple-400 mb-4"></i>
              <p className="text-white text-xl">Loading dashboard data...</p>
            </div>
          </div>
        ) : (
          <>
            {/* Stats Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
              {/* Total Geofences Card */}
              <div className="bg-white/10 backdrop-blur-xl rounded-2xl p-6 border border-white/20 hover:border-purple-400/50 transition-all duration-300 hover:shadow-xl hover:shadow-purple-500/20">
                <div className="flex items-center justify-between mb-4">
                  <div className="w-14 h-14 bg-gradient-to-br from-purple-500 to-blue-600 rounded-xl flex items-center justify-center">
                    <i className="fas fa-draw-polygon text-white text-2xl"></i>
                  </div>
                  <span className="text-green-400 text-sm font-semibold flex items-center">
                    <i className="fas fa-arrow-up mr-1"></i>
                    Active
                  </span>
                </div>
                <div className="text-4xl font-bold text-white mb-2">
                  {geofences.length}
                </div>
                <div className="text-purple-200 text-sm">Total Geofences</div>
              </div>

              {/* Active Geofences Card */}
              <div className="bg-white/10 backdrop-blur-xl rounded-2xl p-6 border border-white/20 hover:border-green-400/50 transition-all duration-300 hover:shadow-xl hover:shadow-green-500/20">
                <div className="flex items-center justify-between mb-4">
                  <div className="w-14 h-14 bg-gradient-to-br from-green-500 to-emerald-600 rounded-xl flex items-center justify-center">
                    <i className="fas fa-shield-alt text-white text-2xl"></i>
                  </div>
                  <span className="text-green-400 text-sm font-semibold">
                    Live
                  </span>
                </div>
                <div className="text-4xl font-bold text-white mb-2">
                  {geofences.filter((g) => g.isActive).length}
                </div>
                <div className="text-purple-200 text-sm">Active Zones</div>
              </div>

              {/* Alerts Card */}
              <div className="bg-white/10 backdrop-blur-xl rounded-2xl p-6 border border-white/20 hover:border-red-400/50 transition-all duration-300 hover:shadow-xl hover:shadow-red-500/20">
                <div className="flex items-center justify-between mb-4">
                  <div className="w-14 h-14 bg-gradient-to-br from-red-500 to-pink-600 rounded-xl flex items-center justify-center">
                    <i className="fas fa-exclamation-triangle text-white text-2xl"></i>
                  </div>
                  <span className="text-red-400 text-sm font-semibold">
                    Recent
                  </span>
                </div>
                <div className="text-4xl font-bold text-white mb-2">
                  {alertCount}
                </div>
                <div className="text-purple-200 text-sm">Alert Events</div>
              </div>

              {/* Location Status Card */}
              <div className="bg-white/10 backdrop-blur-xl rounded-2xl p-6 border border-white/20 hover:border-blue-400/50 transition-all duration-300 hover:shadow-xl hover:shadow-blue-500/20">
                <div className="flex items-center justify-between mb-4">
                  <div className="w-14 h-14 bg-gradient-to-br from-blue-500 to-cyan-600 rounded-xl flex items-center justify-center">
                    <i className="fas fa-location-dot text-white text-2xl"></i>
                  </div>
                  <span className="text-blue-400 text-sm font-semibold flex items-center">
                    <span className="w-2 h-2 bg-blue-400 rounded-full mr-2 animate-pulse"></span>
                    Live
                  </span>
                </div>
                <div className="text-2xl font-bold text-white mb-2">
                  {userLocation.lat.toFixed(4)}, {userLocation.lng.toFixed(4)}
                </div>
                <div className="text-purple-200 text-sm">Your Location</div>
              </div>
            </div>

            {/* Main Content Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Map Section - Takes 2 columns */}
              <div className="lg:col-span-2">
                <div className="bg-white/10 backdrop-blur-xl rounded-2xl p-6 border border-white/20 hover:shadow-xl hover:shadow-purple-500/20 transition-all duration-300">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <h2 className="text-2xl font-bold text-white flex items-center">
                        <i className="fas fa-map-marked-alt mr-3 text-purple-400"></i>
                        Live Geofence Map
                      </h2>
                      <div className="flex items-center gap-4 mt-2 text-sm">
                        {/* Geofence Status */}
                        <span className={`flex items-center px-3 py-1 rounded-lg ${
                          isInsideGeofence 
                            ? 'bg-green-500/20 text-green-400' 
                            : 'bg-gray-500/20 text-gray-400'
                        }`}>
                          <i className={`fas fa-shield-alt mr-2 ${isInsideGeofence ? 'animate-pulse' : ''}`}></i>
                          {isInsideGeofence ? 'Inside Geofence' : 'Outside Geofence'}
                        </span>
                        
                        {/* Location Accuracy */}
                        {locationAccuracy && (
                          <span className="flex items-center text-purple-300">
                            <i className="fas fa-crosshairs mr-2"></i>
                            Accuracy: ±{Math.round(locationAccuracy)}m
                          </span>
                        )}
                        
                        {/* Nearest Geofence */}
                        {nearestGeofence && (
                          <span className="flex items-center text-blue-300">
                            <i className="fas fa-map-pin mr-2"></i>
                            {nearestGeofence.distance}m to {nearestGeofence.name}
                          </span>
                        )}
                      </div>
                    </div>
                    <button
                      onClick={handlePanic}
                      className="px-6 py-3 bg-gradient-to-r from-red-600 to-pink-600 hover:from-red-700 hover:to-pink-700 text-white font-bold rounded-xl shadow-lg hover:shadow-2xl hover:shadow-red-500/50 transition-all duration-300 transform hover:scale-105"
                    >
                      <i className="fas fa-exclamation-triangle mr-2"></i>
                      Emergency SOS
                    </button>
                  </div>

                  {/* Map Layer Selector */}
                  <div className="mb-4 flex flex-wrap gap-2">
                    {Object.entries(mapLayers).map(([key, layer]) => (
                      <button
                        key={key}
                        onClick={() => setMapLayer(key)}
                        className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-all duration-300 ${
                          mapLayer === key
                            ? 'bg-gradient-to-r from-purple-600 to-blue-600 text-white shadow-lg shadow-purple-500/50'
                            : 'bg-white/10 text-purple-200 hover:bg-white/20 hover:text-white'
                        }`}
                      >
                        <i className={`fas ${layer.icon}`}></i>
                        <span>{layer.name}</span>
                      </button>
                    ))}
                  </div>

                  <div className="relative rounded-xl overflow-hidden border-2 border-white/20 h-[500px]">
                    <MapContainer
                      ref={mapRef}
                      center={[userLocation.lat, userLocation.lng]}
                      zoom={13}
                      style={{ height: "100%", width: "100%" }}
                      zoomControl={true}
                    >
                      <TileLayer 
                        url={mapLayers[mapLayer].url}
                        attribution={mapLayers[mapLayer].attribution}
                        key={mapLayer}
                      />
                      <RecenterMap location={userLocation} />
                      <MapClickHandler onMapClick={handleMapClick} />

                      {/* User Location Marker */}
                      <Marker
                        position={[userLocation.lat, userLocation.lng]}
                        icon={userIcon}
                      >
                        <Popup>
                          <div className="text-gray-900 min-w-[200px]">
                            <b className="text-lg">📍 Your Location</b>
                            <br />
                            <span className="text-sm">
                              Lat: {userLocation.lat.toFixed(6)}
                              <br />
                              Lng: {userLocation.lng.toFixed(6)}
                            </span>
                            {locationAccuracy && (
                              <>
                                <br />
                                <span className="text-sm text-green-600">
                                  Accuracy: ±{Math.round(locationAccuracy)}m
                                </span>
                              </>
                            )}
                            <br />
                            <span className={`text-sm font-semibold ${
                              isInsideGeofence ? 'text-green-600' : 'text-gray-600'
                            }`}>
                              Status: {isInsideGeofence ? '✅ Inside Zone' : '🔓 Outside Zone'}
                            </span>
                          </div>
                        </Popup>
                      </Marker>

                      {/* Map Click Marker */}
                      {mapClickLocation && (
                        <Marker
                          position={[mapClickLocation.lat, mapClickLocation.lng]}
                        >
                          <Popup>
                            <div className="text-gray-900">
                              <b>📌 Selected Location</b>
                              <br />
                              Lat: {mapClickLocation.lat.toFixed(6)}
                              <br />
                              Lng: {mapClickLocation.lng.toFixed(6)}
                            </div>
                          </Popup>
                        </Marker>
                      )}

                      {/* Geofence Circles and Center Markers */}
                      {geofences.map((geo) => (
                        <React.Fragment key={geo._id}>
                          {/* Geofence Circle */}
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
                          >
                            <Popup>
                              <div className="text-gray-900 min-w-[250px]">
                                <b className="text-lg">{geo.name}</b>
                                <br />
                                <div className="mt-2 space-y-1">
                                  <div className="flex justify-between">
                                    <span>📏 Radius:</span>
                                    <span className="font-semibold">{geo.radius}m</span>
                                  </div>
                                  <div className="flex justify-between">
                                    <span>⏱️ Duration:</span>
                                    <span className="font-semibold">{geo.duration}h</span>
                                  </div>
                                  <div className="flex justify-between">
                                    <span>📍 Center:</span>
                                    <span className="text-xs">
                                      {geo.latitude.toFixed(4)}, {geo.longitude.toFixed(4)}
                                    </span>
                                  </div>
                                  <div className="flex justify-between items-center">
                                    <span>Status:</span>
                                    <span
                                      className={`px-2 py-1 rounded text-xs font-semibold ${
                                        geo.isActive
                                          ? "bg-green-100 text-green-600"
                                          : "bg-red-100 text-red-600"
                                      }`}
                                    >
                                      {geo.isActive ? "🟢 Active" : "🔴 Inactive"}
                                    </span>
                                  </div>
                                </div>
                              </div>
                            </Popup>
                          </Circle>
                          
                          {/* Geofence Center Marker */}
                          <Marker
                            position={[geo.latitude, geo.longitude]}
                            icon={geofenceIcon}
                          >
                            <Popup>
                              <div className="text-gray-900">
                                <b>{geo.name} - Center</b>
                                <br />
                                <span className="text-sm">
                                  Lat: {geo.latitude.toFixed(6)}
                                  <br />
                                  Lng: {geo.longitude.toFixed(6)}
                                </span>
                              </div>
                            </Popup>
                          </Marker>
                        </React.Fragment>
                      ))}
                    </MapContainer>
                  </div>

                  {/* Enhanced Map Legend */}
                  <div className="mt-4 flex flex-wrap items-center justify-center gap-4 text-sm">
                    <div className="flex items-center bg-white/5 px-3 py-2 rounded-lg">
                      <div className="w-4 h-4 bg-green-500 rounded-full mr-2 shadow-lg shadow-green-500/50"></div>
                      <span className="text-purple-200">Active Zone</span>
                    </div>
                    <div className="flex items-center bg-white/5 px-3 py-2 rounded-lg">
                      <div className="w-4 h-4 bg-red-500 rounded-full mr-2 shadow-lg shadow-red-500/50"></div>
                      <span className="text-purple-200">Inactive Zone</span>
                    </div>
                    <div className="flex items-center bg-white/5 px-3 py-2 rounded-lg">
                      <i className="fas fa-user text-blue-400 mr-2"></i>
                      <span className="text-purple-200">Your Position</span>
                    </div>
                    <div className="flex items-center bg-white/5 px-3 py-2 rounded-lg">
                      <i className="fas fa-map-pin text-purple-400 mr-2"></i>
                      <span className="text-purple-200">Zone Center</span>
                    </div>
                    <div className="flex items-center bg-white/5 px-3 py-2 rounded-lg">
                      <i className="fas fa-mouse-pointer text-yellow-400 mr-2"></i>
                      <span className="text-purple-200">Click to Mark</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Activity Feed Section */}
              <div className="lg:col-span-1">
                <div className="bg-white/10 backdrop-blur-xl rounded-2xl p-6 border border-white/20 hover:shadow-xl hover:shadow-purple-500/20 transition-all duration-300 h-full">
                  <div className="flex items-center justify-between mb-6">
                    <h2 className="text-2xl font-bold text-white flex items-center">
                      <i className="fas fa-bell mr-3 text-purple-400"></i>
                      Recent Activity
                    </h2>
                    <span className="px-3 py-1 bg-purple-500/30 text-purple-200 rounded-full text-xs font-semibold">
                      Live
                    </span>
                  </div>

                  {activityFeed.length === 0 ? (
                    <div className="text-center py-12">
                      <i className="fas fa-inbox text-6xl text-purple-300/30 mb-4"></i>
                      <p className="text-purple-300 text-sm">
                        No recent activity found
                      </p>
                      <p className="text-purple-400/50 text-xs mt-2">
                        Events will appear here
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-4 max-h-[500px] overflow-y-auto pr-2 custom-scrollbar">
                      {activityFeed.map((alert, index) => (
                        <div
                          key={alert._id}
                          className="bg-white/5 backdrop-blur-sm rounded-xl p-4 border border-white/10 hover:border-purple-400/50 transition-all duration-300 hover:bg-white/10"
                          style={{
                            animation: `slideIn 0.3s ease-out ${index * 0.1}s both`,
                          }}
                        >
                          <div className="flex items-start gap-3">
                            <div
                              className={`w-10 h-10 rounded-lg bg-gradient-to-br ${
                                alert.type === "ENTRY"
                                  ? "from-green-500 to-emerald-600"
                                  : alert.type === "EXIT"
                                  ? "from-blue-500 to-cyan-600"
                                  : alert.type === "BREACH"
                                  ? "from-red-500 to-pink-600"
                                  : "from-yellow-500 to-orange-600"
                              } flex items-center justify-center flex-shrink-0`}
                            >
                              <i
                                className={`fas ${getAlertIcon(
                                  alert.type
                                )} text-white`}
                              ></i>
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between mb-1">
                                <span
                                  className={`font-semibold ${getAlertColor(
                                    alert.type
                                  )}`}
                                >
                                  {alert.type.replace("_", " ")}
                                </span>
                                <span className="text-purple-300 text-xs">
                                  {new Date(
                                    alert.createdAt
                                  ).toLocaleTimeString()}
                                </span>
                              </div>
                              <p className="text-purple-200 text-sm break-words">
                                {alert.message || "No details available"}
                              </p>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </>
        )}
      </main>

      <style jsx>{`
        @keyframes slideIn {
          from {
            opacity: 0;
            transform: translateX(20px);
          }
          to {
            opacity: 1;
            transform: translateX(0);
          }
        }

        .custom-scrollbar::-webkit-scrollbar {
          width: 6px;
        }

        .custom-scrollbar::-webkit-scrollbar-track {
          background: rgba(255, 255, 255, 0.05);
          border-radius: 10px;
        }

        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: rgba(167, 139, 250, 0.5);
          border-radius: 10px;
        }

        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: rgba(167, 139, 250, 0.7);
        }
      `}</style>
    </div>
  );
}

export default Dashboard;

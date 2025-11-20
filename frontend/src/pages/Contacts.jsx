import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { toast, ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import ContactForm from "../components/ContactForm";
import ContactTable from "../components/ContactTable.jsx";
import Sidebar from "../components/Sidebar";
import { useSidebar } from "../context/SidebarContext";

function Contacts() {
  const { isCollapsed } = useSidebar();
  const navigate = useNavigate();
  const { token, isAuthenticated } = useSelector((state) => state.auth);
  const [contacts, setContacts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [stats, setStats] = useState({
    total: 0,
    active: 0,
    notificationsSent: 0,
  });

  // Check authentication
  useEffect(() => {
    if (!isAuthenticated) {
      toast.error("Please login to access this page");
      navigate("/login");
    }
  }, [isAuthenticated, navigate]);

  // Fetch contacts
  const fetchContacts = async () => {
    if (!token) return;
    
    try {
      setLoading(true);
      const res = await fetch("/api/contacts", {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!res.ok) {
        throw new Error(`HTTP error! status: ${res.status}`);
      }

      const data = await res.json();
      if (data.success) {
        setContacts(data.data || []);
        setStats({
          total: data.data.length,
          active: data.data.filter(c => c.isActive).length,
          notificationsSent: 0, // This would come from alerts data
        });
      }
    } catch (err) {
      console.error("Error fetching contacts:", err);
      toast.error("⚠️ Failed to fetch contacts");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isAuthenticated && token) {
      fetchContacts();
    }
  }, [isAuthenticated, token]);

  // Filter contacts based on search
  const filteredContacts = contacts.filter(contact =>
    contact.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (contact.email && contact.email.toLowerCase().includes(searchTerm.toLowerCase())) ||
    (contact.mobile && contact.mobile.includes(searchTerm))
  );

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-purple-900 to-violet-900 flex">
      <ToastContainer position="top-right" autoClose={3000} />
      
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
          <div className="flex items-center justify-between flex-wrap gap-4">
            <div>
              <h1 className="text-4xl font-bold text-white mb-2 flex items-center">
                <i className="fas fa-users mr-4 text-purple-400"></i>
                Manage Contacts
              </h1>
              <p className="text-purple-200 text-sm">
                Add and manage emergency contacts for alerts and notifications
              </p>
            </div>

            <div className="flex items-center gap-2 px-4 py-2 bg-white/10 backdrop-blur-xl border border-white/20 rounded-xl">
              <i className="fas fa-info-circle text-blue-400"></i>
              <span className="text-white text-sm font-medium">
                Total Contacts: {loading ? "..." : stats.total}
              </span>
            </div>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <div className="bg-white/10 backdrop-blur-xl rounded-2xl p-6 border border-white/20 hover:border-purple-400/50 transition-all duration-300 hover:shadow-xl hover:shadow-purple-500/20">
            <div className="flex items-center justify-between mb-4">
              <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-cyan-600 rounded-xl flex items-center justify-center">
                <i className="fas fa-user-friends text-white text-xl"></i>
              </div>
            </div>
            <div className="text-3xl font-bold text-white mb-1">
              {loading ? "..." : stats.total}
            </div>
            <div className="text-purple-200 text-sm">Total Contacts</div>
          </div>

          <div className="bg-white/10 backdrop-blur-xl rounded-2xl p-6 border border-white/20 hover:border-green-400/50 transition-all duration-300 hover:shadow-xl hover:shadow-green-500/20">
            <div className="flex items-center justify-between mb-4">
              <div className="w-12 h-12 bg-gradient-to-br from-green-500 to-emerald-600 rounded-xl flex items-center justify-center">
                <i className="fas fa-check-circle text-white text-xl"></i>
              </div>
            </div>
            <div className="text-3xl font-bold text-white mb-1">
              {loading ? "..." : stats.active}
            </div>
            <div className="text-purple-200 text-sm">Active Contacts</div>
          </div>

          <div className="bg-white/10 backdrop-blur-xl rounded-2xl p-6 border border-white/20 hover:border-yellow-400/50 transition-all duration-300 hover:shadow-xl hover:shadow-yellow-500/20">
            <div className="flex items-center justify-between mb-4">
              <div className="w-12 h-12 bg-gradient-to-br from-yellow-500 to-orange-600 rounded-xl flex items-center justify-center">
                <i className="fas fa-bell text-white text-xl"></i>
              </div>
            </div>
            <div className="text-3xl font-bold text-white mb-1">
              {stats.notificationsSent}
            </div>
            <div className="text-purple-200 text-sm">Notifications Sent</div>
          </div>
        </div>

        {/* Add Contact Form Container */}
        <div className="bg-white/10 backdrop-blur-xl rounded-2xl border border-white/20 overflow-hidden hover:shadow-xl hover:shadow-purple-500/20 transition-all duration-300 mb-8">
          <div className="p-6 border-b border-white/20">
            <h2 className="text-2xl font-bold text-white flex items-center">
              <i className="fas fa-user-plus mr-3 text-purple-400"></i>
              Add New Contact
            </h2>
          </div>
          
          <div className="p-6">
            <ContactForm onContactAdded={fetchContacts} />
          </div>
        </div>

        {/* Contacts Table Container */}
        <div className="bg-white/10 backdrop-blur-xl rounded-2xl border border-white/20 overflow-hidden hover:shadow-xl hover:shadow-purple-500/20 transition-all duration-300">
          <div className="p-6 border-b border-white/20">
            <div className="flex items-center justify-between flex-wrap gap-4">
              <h2 className="text-2xl font-bold text-white flex items-center">
                <i className="fas fa-address-book mr-3 text-purple-400"></i>
                Contact List
              </h2>
              
              {/* Search Bar */}
              <div className="relative">
                <input
                  type="text"
                  placeholder="Search contacts..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="px-4 py-2 pl-10 bg-white/5 border border-white/20 rounded-xl text-white placeholder-purple-300/50 focus:outline-none focus:border-purple-400 focus:ring-2 focus:ring-purple-500/20 transition-all"
                />
                <i className="fas fa-search absolute left-3 top-1/2 -translate-y-1/2 text-purple-300"></i>
              </div>
            </div>
          </div>
          
          <div className="p-6">
            {loading ? (
              <div className="text-center py-12">
                <i className="fas fa-spinner fa-spin text-6xl text-purple-400 mb-4"></i>
                <p className="text-white text-xl">Loading contacts...</p>
              </div>
            ) : filteredContacts.length === 0 ? (
              <div className="text-center py-12">
                <i className="fas fa-user-slash text-6xl text-purple-300/30 mb-4"></i>
                <p className="text-purple-300 text-lg">
                  {searchTerm ? "No contacts found matching your search" : "No contacts added yet"}
                </p>
                <p className="text-purple-400/50 text-sm mt-2">
                  {searchTerm ? "Try a different search term" : "Add your first emergency contact above"}
                </p>
              </div>
            ) : (
              <ContactTable contacts={filteredContacts} onContactUpdated={fetchContacts} />
            )}
          </div>
        </div>

        {/* Contact Info Section */}
        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Contact Methods */}
          <div className="bg-white/10 backdrop-blur-xl rounded-2xl p-6 border border-white/20">
            <h3 className="text-xl font-bold text-white mb-4 flex items-center">
              <i className="fas fa-paper-plane mr-3 text-purple-400"></i>
              Notification Methods
            </h3>
            <div className="space-y-3">
              <div className="flex items-center justify-between p-3 bg-white/5 rounded-xl border border-white/10">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-blue-500/20 rounded-lg flex items-center justify-center">
                    <i className="fas fa-envelope text-blue-400"></i>
                  </div>
                  <span className="text-white font-medium">Email</span>
                </div>
                <span className="text-green-400 text-sm">Active</span>
              </div>
              
              <div className="flex items-center justify-between p-3 bg-white/5 rounded-xl border border-white/10">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-green-500/20 rounded-lg flex items-center justify-center">
                    <i className="fas fa-sms text-green-400"></i>
                  </div>
                  <span className="text-white font-medium">SMS</span>
                </div>
                <span className="text-green-400 text-sm">Active</span>
              </div>
              
              <div className="flex items-center justify-between p-3 bg-white/5 rounded-xl border border-white/10">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-purple-500/20 rounded-lg flex items-center justify-center">
                    <i className="fas fa-phone text-purple-400"></i>
                  </div>
                  <span className="text-white font-medium">Phone Call</span>
                </div>
                <span className="text-green-400 text-sm">Active</span>
              </div>
            </div>
          </div>

          {/* Quick Tips */}
          <div className="bg-white/10 backdrop-blur-xl rounded-2xl p-6 border border-white/20">
            <h3 className="text-xl font-bold text-white mb-4 flex items-center">
              <i className="fas fa-lightbulb mr-3 text-purple-400"></i>
              Quick Tips
            </h3>
            <div className="space-y-3 text-purple-200 text-sm">
              <div className="flex items-start gap-3 p-3 bg-white/5 rounded-xl">
                <i className="fas fa-check-circle text-green-400 mt-1"></i>
                <p>Add multiple contacts for redundancy in emergency situations</p>
              </div>
              <div className="flex items-start gap-3 p-3 bg-white/5 rounded-xl">
                <i className="fas fa-check-circle text-green-400 mt-1"></i>
                <p>Keep contact information up-to-date for reliable notifications</p>
              </div>
              <div className="flex items-start gap-3 p-3 bg-white/5 rounded-xl">
                <i className="fas fa-check-circle text-green-400 mt-1"></i>
                <p>Test notification delivery regularly to ensure system reliability</p>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

export default Contacts;

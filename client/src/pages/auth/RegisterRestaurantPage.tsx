import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Check,
  ClipboardCheck,
  Clock,
  FileBadge,
  FileText,
  KeyRound,
  Landmark,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  Store,
  User,
  Eye,
  EyeOff,
  AlertCircle,
  ArrowRight,
  ArrowLeft,
} from 'lucide-react';
import { Button, Input, Card, CardContent } from '@/components/ui';
import { useAuthStore } from '@/store/authStore';
import { authService } from '@/services/authService';

type Step = 'account' | 'business' | 'floorPlan' | 'verification';

const INDIAN_PHONE_REGEX = /^(?:\+91[\s-]?)?[6-9]\d{9}$/;
const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const FSSAI_REGEX = /^\d{14}$/;
const PAN_REGEX = /^[A-Z]{5}[0-9]{4}[A-Z]$/;

const indianStates = [
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Delhi',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
  'Jammu and Kashmir',
  'Ladakh',
  'Chandigarh',
  'Puducherry',
];

const cuisineTypes = [
  'North Indian',
  'South Indian',
  'Mughlai',
  'Biryani & Kebab',
  'Street Food',
  'Regional Thali',
  'Chinese',
  'Italian',
  'Cafe & Bakery',
  'Fine Dining',
  'Multi-Cuisine',
  'Cloud Kitchen',
];

const stepMeta: Array<{ id: Step; label: string }> = [
  { id: 'account', label: 'Account' },
  { id: 'business', label: 'Business' },
  { id: 'floorPlan', label: 'Floor Plan' },
  { id: 'verification', label: 'Verification' },
];

const normalizePhone = (value: string) => {
  const digits = value.replace(/\D/g, '');
  if (digits.length === 10) return `+91${digits}`;
  if (digits.length === 12 && digits.startsWith('91')) return `+${digits}`;
  return value.trim();
};

export function RegisterRestaurantPage() {
  const navigate = useNavigate();
  const { isAuthenticated, user, setAuth, logout } = useAuthStore();

  // If already logged in as restaurant staff, redirect to dashboard
  useEffect(() => {
    const restaurantRoles = ['RESTAURANT_OWNER', 'MANAGER', 'KITCHEN_STAFF'];
    if (isAuthenticated && user && restaurantRoles.includes(user.role)) {
      navigate('/manage', { replace: true });
    }
  }, [isAuthenticated, user, navigate]);

  // If logged in as different role, logout automatically
  useEffect(() => {
    const restaurantRoles = ['RESTAURANT_OWNER', 'MANAGER', 'KITCHEN_STAFF'];
    if (isAuthenticated && user && !restaurantRoles.includes(user.role)) {
      logout();
    }
  }, [isAuthenticated, user, logout]);

  const [step, setStep] = useState<Step>('account');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const [formData, setFormData] = useState({
    // Step 1 - Account
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',

    // Step 2 - Business
    restaurantName: '',
    legalEntityName: '',
    description: '',
    cuisineType: '',
    restaurantPhone: '',

    // Step 3 - Floor Plan + Address
    addressLine1: '',
    landmark: '',
    city: '',
    state: '',
    pincode: '',
    openTime: '09:00',
    closeTime: '23:00',
    averageWaitTime: '25',
    tableCount: '12',
    seatingCapacity: '48',
    avgDiningDuration: '75',

    // Step 4 - Verification
    gstin: '',
    fssaiNumber: '',
    panNumber: '',
    acceptTerms: false,
    acceptGstDeclaration: false,
    acceptFssaiDeclaration: false,
  });

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    const { name, value, type } = e.target as HTMLInputElement;
    const checked = (e.target as HTMLInputElement).checked;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
    setError('');
  };

  const passwordRequirements = [
    { label: 'At least 8 characters', met: formData.password.length >= 8 },
    { label: 'Contains a number', met: /\d/.test(formData.password) },
    { label: 'Contains uppercase', met: /[A-Z]/.test(formData.password) },
    { label: 'Contains lowercase', met: /[a-z]/.test(formData.password) },
  ];

  const isPasswordValid = passwordRequirements.every((req) => req.met);
  const doPasswordsMatch =
    formData.password === formData.confirmPassword && formData.confirmPassword !== '';

  const validateStep = (currentStep: Step): boolean => {
    switch (currentStep) {
      case 'account':
        if (!formData.firstName || !formData.lastName || !formData.email || !formData.phone) {
          setError('Please fill in all fields');
          return false;
        }
        if (!INDIAN_PHONE_REGEX.test(formData.phone.trim())) {
          setError('Enter a valid Indian mobile number (10 digits).');
          return false;
        }
        if (!isPasswordValid) {
          setError('Please meet all password requirements');
          return false;
        }
        if (!doPasswordsMatch) {
          setError('Passwords do not match');
          return false;
        }
        return true;
      case 'business':
        if (!formData.restaurantName || !formData.legalEntityName || !formData.cuisineType) {
          setError('Please fill in all business details');
          return false;
        }
        if (!formData.restaurantPhone || !INDIAN_PHONE_REGEX.test(formData.restaurantPhone.trim())) {
          setError('Enter a valid restaurant contact number');
          return false;
        }
        return true;
      case 'floorPlan':
        if (!formData.addressLine1 || !formData.city || !formData.state || !formData.pincode) {
          setError('Please fill in all address fields');
          return false;
        }
        if (!/^[1-9][0-9]{5}$/.test(formData.pincode.trim())) {
          setError('Pincode must be a valid 6-digit Indian code');
          return false;
        }
        if (formData.openTime >= formData.closeTime) {
          setError('Closing time must be after opening time');
          return false;
        }
        if (Number(formData.tableCount) <= 0 || Number(formData.seatingCapacity) <= 0) {
          setError('Table count and seating capacity must be greater than zero');
          return false;
        }
        return true;
      case 'verification':
        if (!GSTIN_REGEX.test(formData.gstin.toUpperCase())) {
          setError('Enter a valid GSTIN number');
          return false;
        }
        if (!FSSAI_REGEX.test(formData.fssaiNumber.trim())) {
          setError('FSSAI license must be a 14-digit number');
          return false;
        }
        if (!PAN_REGEX.test(formData.panNumber.toUpperCase())) {
          setError('Enter a valid PAN number');
          return false;
        }
        if (!formData.acceptTerms || !formData.acceptGstDeclaration || !formData.acceptFssaiDeclaration) {
          setError('Please accept all declarations to continue');
          return false;
        }
        return true;
      default:
        return true;
    }
  };

  const handleNext = () => {
    if (!validateStep(step)) return;

    if (step === 'account') setStep('business');
    else if (step === 'business') setStep('floorPlan');
    else if (step === 'floorPlan') setStep('verification');
  };

  const handleBack = () => {
    if (step === 'business') setStep('account');
    else if (step === 'floorPlan') setStep('business');
    else if (step === 'verification') setStep('floorPlan');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateStep(step)) return;

    setIsLoading(true);

    try {
      const ownerName = `${formData.firstName} ${formData.lastName}`.trim();
      const complianceBlock = `Compliance: GSTIN ${formData.gstin.toUpperCase()}, FSSAI ${formData.fssaiNumber}, PAN ${formData.panNumber.toUpperCase()}`;
      const operationsBlock = `Ops Baseline: ${formData.tableCount} tables, ${formData.seatingCapacity} seats, avg dining ${formData.avgDiningDuration} mins`;
      const finalDescription = [formData.description, complianceBlock, operationsBlock]
        .filter(Boolean)
        .join('\n');

      const response = await authService.registerRestaurant({
        name: ownerName,
        fullName: ownerName,
        email: formData.email,
        phone: normalizePhone(formData.phone),
        password: formData.password,

        restaurantName: formData.restaurantName,
        description: finalDescription,
        cuisineType: formData.cuisineType,
        address: `${formData.addressLine1}${formData.landmark ? `, ${formData.landmark}` : ''}, ${formData.city}, ${formData.state} ${formData.pincode}, India`,
        restaurantPhone: normalizePhone(formData.restaurantPhone),
        restaurantEmail: formData.email,
        openTime: formData.openTime,
        closeTime: formData.closeTime,
        averageWaitTime: parseInt(formData.averageWaitTime),
      });

      setAuth(response.user, response.accessToken, response.refreshToken);
      navigate('/manage');
    } catch (err: any) {
      setError(err.response?.data?.message || 'Registration failed. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const currentStepIndex = stepMeta.findIndex((s) => s.id === step);

  return (
    <div className="min-h-screen bg-[#f3f4f8] flex flex-col">
      <header className="p-4 border-b border-neutral-200 bg-white/90 backdrop-blur-xl">
        <Link to="/" className="flex items-center gap-2 w-fit">
          <div className="w-10 h-10 bg-primary rounded-xl flex items-center justify-center">
            <span className="text-white font-bold text-xl">Q</span>
          </div>
          <span className="font-heading font-bold text-xl text-neutral-900">
            QueueDine
          </span>
        </Link>
      </header>

      <main className="flex-1 flex items-center justify-center p-4 py-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="w-full max-w-4xl"
        >
          <Card className="shadow-floating rounded-[1.75rem] border-neutral-200">
            <CardContent className="p-6 md:p-8">
              <div className="text-center mb-7">
                <h1 className="text-3xl font-heading font-extrabold text-neutral-900 tracking-tight mb-2">
                  Join the QueueDine Network
                </h1>
                <p className="text-neutral-600">
                  Enable AI-powered operations and complete your partner onboarding for India.
                </p>
              </div>

              <div className="grid grid-cols-4 gap-2 md:gap-4 mb-8">
                {stepMeta.map((s, index) => (
                  <div key={s.id} className="flex flex-col items-center">
                    <div
                      className={`w-10 h-10 rounded-full flex items-center justify-center font-bold transition-colors ${
                        index <= currentStepIndex
                          ? 'bg-primary text-white'
                          : 'bg-neutral-100 text-neutral-400'
                      }`}
                    >
                      {index < currentStepIndex ? (
                        <Check className="w-5 h-5" />
                      ) : (
                        index + 1
                      )}
                    </div>
                    <p className={`text-[11px] font-bold uppercase mt-2 tracking-[0.08em] ${index <= currentStepIndex ? 'text-primary' : 'text-neutral-400'}`}>
                      {s.label}
                    </p>
                  </div>
                ))}
              </div>

              {error && (
                <motion.div
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="mb-6 p-4 bg-error/10 border border-error/20 rounded-xl flex items-center gap-3 text-error"
                >
                  <AlertCircle className="w-5 h-5 flex-shrink-0" />
                  <p className="text-sm">{error}</p>
                </motion.div>
              )}

              <form onSubmit={handleSubmit}>
                <AnimatePresence mode="wait">
                  {step === 'account' && (
                    <motion.div
                      key="account"
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -20 }}
                      className="space-y-5"
                    >
                      <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 text-xs text-neutral-600 font-medium">
                        <p className="font-bold text-neutral-900 mb-1">Owner Information</p>
                        Create your administrator account to manage your restaurant on QueueDine.
                      </div>

                      <div className="grid md:grid-cols-2 gap-4">
                        <Input
                          label="First Name"
                          type="text"
                          name="firstName"
                          placeholder="John"
                          value={formData.firstName}
                          onChange={handleChange}
                          leftIcon={<User className="w-5 h-5" />}
                          required
                        />
                        <Input
                          label="Last Name"
                          type="text"
                          name="lastName"
                          placeholder="Doe"
                          value={formData.lastName}
                          onChange={handleChange}
                          leftIcon={<User className="w-5 h-5" />}
                          required
                        />
                      </div>

                      <Input
                        label="Work Email"
                        type="email"
                        name="email"
                        placeholder="owner@restaurant.in"
                        value={formData.email}
                        onChange={handleChange}
                        leftIcon={<Mail className="w-5 h-5" />}
                        required
                      />

                      <Input
                        label="Phone Number"
                        type="tel"
                        name="phone"
                        placeholder="+91 98XXXXXXXX"
                        value={formData.phone}
                        onChange={handleChange}
                        leftIcon={<Phone className="w-5 h-5" />}
                        helperText="Use your primary WhatsApp-enabled number for real-time ops alerts."
                        required
                      />

                      <div>
                        <Input
                          label="Password"
                          type={showPassword ? 'text' : 'password'}
                          name="password"
                          placeholder="Create a password"
                          value={formData.password}
                          onChange={handleChange}
                          leftIcon={<KeyRound className="w-5 h-5" />}
                          rightIcon={
                            <button
                              type="button"
                              onClick={() => setShowPassword(!showPassword)}
                              className="text-neutral-400 hover:text-neutral-600"
                            >
                              {showPassword ? (
                                <EyeOff className="w-5 h-5" />
                              ) : (
                                <Eye className="w-5 h-5" />
                              )}
                            </button>
                          }
                          required
                        />
                        {formData.password && (
                          <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            className="mt-3 grid grid-cols-2 gap-2"
                          >
                            {passwordRequirements.map((req, index) => (
                              <div
                                key={index}
                                className={`flex items-center gap-2 text-xs ${
                                  req.met ? 'text-success' : 'text-neutral-400'
                                }`}
                              >
                                <Check className={`w-3 h-3 ${req.met ? 'opacity-100' : 'opacity-50'}`} />
                                {req.label}
                              </div>
                            ))}
                          </motion.div>
                        )}
                      </div>

                      <Input
                        label="Confirm Password"
                        type={showPassword ? 'text' : 'password'}
                        name="confirmPassword"
                        placeholder="Confirm your password"
                        value={formData.confirmPassword}
                        onChange={handleChange}
                        leftIcon={<KeyRound className="w-5 h-5" />}
                        error={
                          formData.confirmPassword && !doPasswordsMatch
                            ? 'Passwords do not match'
                            : undefined
                        }
                        required
                      />
                    </motion.div>
                  )}

                  {step === 'business' && (
                    <motion.div
                      key="business"
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -20 }}
                      className="space-y-5"
                    >
                      <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 text-xs text-neutral-600 font-medium">
                        <p className="font-bold text-neutral-900 mb-1">Business Identity</p>
                        Capture your brand, legal business name, and core dining profile for marketplace placement.
                      </div>

                      <Input
                        label="Brand / Outlet Name"
                        type="text"
                        name="restaurantName"
                        placeholder="The Golden Grill & Bar"
                        value={formData.restaurantName}
                        onChange={handleChange}
                        leftIcon={<Store className="w-5 h-5" />}
                        required
                      />

                      <Input
                        label="Legal Entity Name"
                        type="text"
                        name="legalEntityName"
                        placeholder="Golden Hospitality Private Limited"
                        value={formData.legalEntityName}
                        onChange={handleChange}
                        leftIcon={<Landmark className="w-5 h-5" />}
                        required
                      />

                      <div>
                        <label className="block text-sm font-medium text-neutral-700 mb-2">
                          Cuisine Focus
                        </label>
                        <select
                          name="cuisineType"
                          value={formData.cuisineType}
                          onChange={handleChange}
                          className="w-full px-4 py-3 bg-white border border-neutral-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-all"
                          required
                        >
                          <option value="">Select primary cuisine</option>
                          {cuisineTypes.map((cuisine) => (
                            <option key={cuisine} value={cuisine}>
                              {cuisine}
                            </option>
                          ))}
                        </select>
                      </div>

                      <Input
                        label="Restaurant Contact Number"
                        type="tel"
                        name="restaurantPhone"
                        placeholder="+91 9XXXXXXXXX"
                        value={formData.restaurantPhone}
                        onChange={handleChange}
                        leftIcon={<Phone className="w-5 h-5" />}
                        required
                      />

                      <div>
                        <label className="block text-sm font-medium text-neutral-700 mb-2">
                          Brand Description
                        </label>
                        <textarea
                          name="description"
                          value={formData.description}
                          onChange={handleChange}
                          placeholder="Briefly describe ambience, signature dishes, and ideal audience..."
                          rows={3}
                          className="w-full px-4 py-3 bg-white border border-neutral-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-all resize-none"
                        />
                      </div>
                    </motion.div>
                  )}

                  {step === 'floorPlan' && (
                    <motion.div
                      key="floorPlan"
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -20 }}
                      className="space-y-5"
                    >
                      <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 text-xs text-neutral-600 font-medium">
                        <p className="font-bold text-neutral-900 mb-1">Floor & Operations</p>
                        Configure service timings, seating footprint, and location details for queue prediction accuracy.
                      </div>

                      <Input
                        label="Street Address"
                        type="text"
                        name="addressLine1"
                        placeholder="Shop no / street / area"
                        value={formData.addressLine1}
                        onChange={handleChange}
                        leftIcon={<MapPin className="w-5 h-5" />}
                        required
                      />

                      <Input
                        label="Landmark"
                        type="text"
                        name="landmark"
                        placeholder="Near metro station / mall"
                        value={formData.landmark}
                        onChange={handleChange}
                      />

                      <div className="grid md:grid-cols-3 gap-4">
                        <Input
                          label="City"
                          type="text"
                          name="city"
                          placeholder="Mumbai"
                          value={formData.city}
                          onChange={handleChange}
                          required
                        />

                        <div>
                          <label className="block text-sm font-medium text-neutral-700 mb-2">State / UT</label>
                          <select
                            name="state"
                            value={formData.state}
                            onChange={handleChange}
                            className="w-full px-4 py-3 bg-white border border-neutral-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary"
                            required
                          >
                            <option value="">Select state</option>
                            {indianStates.map((stateName) => (
                              <option key={stateName} value={stateName}>
                                {stateName}
                              </option>
                            ))}
                          </select>
                        </div>

                        <Input
                          label="Pincode"
                          type="text"
                          name="pincode"
                          placeholder="400001"
                          value={formData.pincode}
                          onChange={handleChange}
                          required
                        />
                      </div>

                      <div className="grid md:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-sm font-medium text-neutral-700 mb-2">Open Time</label>
                          <div className="relative">
                            <Clock className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-neutral-400" />
                            <input
                              type="time"
                              name="openTime"
                              value={formData.openTime}
                              onChange={handleChange}
                              className="w-full pl-12 pr-4 py-3 bg-white border border-neutral-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-sm font-medium text-neutral-700 mb-2">Close Time</label>
                          <div className="relative">
                            <Clock className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-neutral-400" />
                            <input
                              type="time"
                              name="closeTime"
                              value={formData.closeTime}
                              onChange={handleChange}
                              className="w-full pl-12 pr-4 py-3 bg-white border border-neutral-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary"
                            />
                          </div>
                        </div>
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-neutral-700 mb-2">AI Baseline Settings</label>
                        <div className="grid grid-cols-3 gap-3">
                          <Input
                            label="Avg Wait (mins)"
                            name="averageWaitTime"
                            type="number"
                            min="5"
                            max="180"
                            value={formData.averageWaitTime}
                            onChange={handleChange}
                            required
                          />
                          <Input
                            label="Table Count"
                            name="tableCount"
                            type="number"
                            min="1"
                            value={formData.tableCount}
                            onChange={handleChange}
                            required
                          />
                          <Input
                            label="Seat Capacity"
                            name="seatingCapacity"
                            type="number"
                            min="1"
                            value={formData.seatingCapacity}
                            onChange={handleChange}
                            required
                          />
                        </div>
                        <div className="mt-3 max-w-xs">
                          <Input
                            label="Avg Dining Duration (mins)"
                            name="avgDiningDuration"
                            type="number"
                            min="30"
                            max="240"
                            value={formData.avgDiningDuration}
                            onChange={handleChange}
                            required
                          />
                        </div>
                      </div>
                    </motion.div>
                  )}

                  {step === 'verification' && (
                    <motion.div
                      key="verification"
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -20 }}
                      className="space-y-5"
                    >
                      <div className="rounded-2xl border border-primary/20 bg-primary/5 p-4 text-xs text-primary-900 font-medium">
                        <p className="font-bold mb-1">Compliance Verification</p>
                        Required for partner approval by the QueueDine admin moderation team.
                      </div>

                      <Input
                        label="GSTIN"
                        type="text"
                        name="gstin"
                        placeholder="27ABCDE1234F1Z5"
                        value={formData.gstin}
                        onChange={handleChange}
                        leftIcon={<FileBadge className="w-5 h-5" />}
                        required
                      />

                      <Input
                        label="FSSAI License Number"
                        type="text"
                        name="fssaiNumber"
                        placeholder="14-digit FSSAI no."
                        value={formData.fssaiNumber}
                        onChange={handleChange}
                        leftIcon={<ShieldCheck className="w-5 h-5" />}
                        required
                      />

                      <Input
                        label="PAN"
                        type="text"
                        name="panNumber"
                        placeholder="ABCDE1234F"
                        value={formData.panNumber}
                        onChange={handleChange}
                        leftIcon={<FileText className="w-5 h-5" />}
                        required
                      />

                      <div className="space-y-3 rounded-2xl border border-neutral-200 p-4 bg-white">
                        <label className="flex items-start gap-3 text-sm text-neutral-700">
                          <input
                            type="checkbox"
                            name="acceptGstDeclaration"
                            checked={formData.acceptGstDeclaration}
                            onChange={handleChange}
                            className="mt-0.5"
                          />
                          <span>I confirm GSTIN belongs to my business entity and can be verified during audit.</span>
                        </label>

                        <label className="flex items-start gap-3 text-sm text-neutral-700">
                          <input
                            type="checkbox"
                            name="acceptFssaiDeclaration"
                            checked={formData.acceptFssaiDeclaration}
                            onChange={handleChange}
                            className="mt-0.5"
                          />
                          <span>I confirm FSSAI details are current and valid for food service operations.</span>
                        </label>

                        <label className="flex items-start gap-3 text-sm text-neutral-700">
                          <input
                            type="checkbox"
                            name="acceptTerms"
                            checked={formData.acceptTerms}
                            onChange={handleChange}
                            className="mt-0.5"
                          />
                          <span>I agree to QueueDine partner terms, settlement policies, and compliance checks.</span>
                        </label>
                      </div>

                      <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 text-xs text-neutral-600">
                        <p className="font-semibold text-neutral-800 mb-1">What happens next?</p>
                        <p>After registration, your application appears in the admin moderation queue for verification and onboarding approval.</p>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                <div className="flex gap-4 mt-8">
                  {step !== 'account' ? (
                    <Button
                      type="button"
                      variant="outline"
                      className="flex-1 h-12"
                      onClick={handleBack}
                      leftIcon={<ArrowLeft className="w-5 h-5" />}
                    >
                      Back
                    </Button>
                  ) : (
                    <div className="flex-1" />
                  )}

                  {step !== 'verification' ? (
                    <Button
                      type="button"
                      className="flex-1 h-12"
                      onClick={handleNext}
                      rightIcon={<ArrowRight className="w-5 h-5" />}
                    >
                      {step === 'account' && 'Continue to Business Info'}
                      {step === 'business' && 'Continue to Floor Plan'}
                      {step === 'floorPlan' && 'Continue to Verification'}
                    </Button>
                  ) : (
                    <Button
                      type="submit"
                      className="flex-1 h-12"
                      leftIcon={<ClipboardCheck className="w-4 h-4" />}
                      isLoading={isLoading}
                    >
                      Submit For Approval
                    </Button>
                  )}
                </div>
              </form>

              <div className="mt-8 text-center">
                <p className="text-neutral-600">
                  Already have an account?{' '}
                  <Link
                    to="/login/restaurant"
                    className="text-primary hover:text-primary-dark font-medium transition-colors"
                  >
                    Sign in
                  </Link>
                </p>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </main>
    </div>
  );
}

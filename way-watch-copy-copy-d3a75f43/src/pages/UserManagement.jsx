import React, { useState, useEffect, useCallback } from 'react';
import { User } from '@/api/entities';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Users, Edit, Shield, User as UserIcon, Save, AlertCircle, Search } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';

const ISSUE_CATEGORIES = [
  { value: "pothole", label: "Pothole" },
  { value: "sewer_damage", label: "Sewer Damage" },
  { value: "road_crack", label: "Road Crack" },
  { value: "waterlogging", label: "Waterlogging" },
  { value: "construction_debris", label: "Construction Debris" },
  { value: "traffic_signal", label: "Traffic Signal" },
  { value: "street_lighting", label: "Street Lighting" },
  { value: "other", label: "Other" }
];

export default function UserManagement() {
  const [currentUser, setCurrentUser] = useState(null);
  const [users, setUsers] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');
  const [editFormData, setEditFormData] = useState({
    is_government: false,
    government_role: '',
    assigned_pincodes_raw_input: '', // For raw text from the textarea
    assigned_categories: [],
    department: '',
    designation: ''
  });

  const checkAdminAccess = useCallback(async () => {
    try {
      const userData = await User.me();
      setCurrentUser(userData);
      if (!userData.is_government || userData.government_role !== 'admin') {
        setError("Access denied. Admin role required.");
        return false;
      }
      return true;
    } catch (error) {
      console.error("Error checking admin access:", error);
      setError("Authentication error. Please login again.");
      return false;
    }
  }, []);

  const loadUsers = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const hasAccess = await checkAdminAccess();
      if (!hasAccess) {
        setIsLoading(false);
        return;
      }

      const allUsers = await User.list();
      setUsers(allUsers);
    } catch (error) {
      console.error("Error loading users:", error);
      if (error.message && error.message.includes("Only admins")) {
        setError("You don't have permission to view users. Admin access required.");
      } else {
        setError("Failed to load users. Please try again.");
      }
    }
    setIsLoading(false);
  }, [checkAdminAccess]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const openEditDialog = (user) => {
    setSelectedUser(user);
    setEditFormData({
      is_government: user.is_government || false,
      government_role: user.government_role || '',
      assigned_pincodes_raw_input: user.assigned_pincodes ? user.assigned_pincodes.join(', ') : '',
      assigned_categories: user.assigned_categories || [],
      department: user.department || '',
      designation: user.designation || ''
    });
    setIsEditDialogOpen(true);
  };

  const handleFormChange = (field, value) => {
    setEditFormData(prev => ({
      ...prev,
      [field]: value
    }));

    if (field === 'government_role' && value !== 'field_officer') {
      setEditFormData(prev => ({
        ...prev,
        assigned_pincodes_raw_input: '',
        assigned_categories: []
      }));
    }
  };

  const handlePincodesChange = (value) => {
    // Directly update the raw string state. This allows any character to be typed.
    setEditFormData(prev => ({
      ...prev,
      assigned_pincodes_raw_input: value
    }));
  };

  const handleCategoryChange = (category, checked) => {
    setEditFormData(prev => ({
      ...prev,
      assigned_categories: checked
        ? [...prev.assigned_categories, category]
        : prev.assigned_categories.filter(c => c !== category)
    }));
  };

  const handleSaveChanges = async () => {
    if (!selectedUser) return;

    setIsSaving(true);
    setError('');

    try {
      // Parse the raw input string into an array of pincodes only on save
      const parsedPincodes = editFormData.assigned_pincodes_raw_input
        .split(/[\s,]+/)
        .map(p => p.trim())
        .filter(p => p.length > 0 && !isNaN(p)); // Keep only valid numbers

      const updateData = {
        is_government: editFormData.is_government,
        government_role: editFormData.government_role,
        assigned_pincodes: parsedPincodes, // Use the clean array
        assigned_categories: editFormData.assigned_categories,
        department: editFormData.department,
        designation: editFormData.designation,
      };

      if (!editFormData.is_government) {
        updateData.government_role = '';
        updateData.assigned_pincodes = [];
        updateData.assigned_categories = [];
        updateData.department = '';
        updateData.designation = '';
      }

      await User.update(selectedUser.id, updateData);
      await loadUsers();
      setIsEditDialogOpen(false);
      setSelectedUser(null);
      alert("User updated successfully!");
    } catch (error) {
      console.error("Error updating user:", error);
      setError("Error updating user. Please try again.");
    }
    setIsSaving(false);
  };

  const getRoleBadge = (user) => {
    if (!user.is_government) {
      return <Badge variant="outline" className="bg-gray-50 text-gray-700">Citizen</Badge>;
    }

    if (user.government_role === 'admin') {
      return <Badge className="bg-red-500">Admin</Badge>;
    }

    if (user.government_role === 'field_officer') {
      return <Badge className="bg-blue-500">Field Officer</Badge>;
    }

    return <Badge className="bg-green-500">Government</Badge>;
  };
  
  const filteredUsers = users.filter(user =>
    user.email.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (error) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 flex items-center justify-center p-4">
        <Card className="max-w-md w-full">
          <CardContent className="p-8 text-center">
            <AlertCircle className="w-12 h-12 mx-auto text-red-500 mb-4" />
            <h3 className="text-lg font-semibold text-slate-900 mb-2">Access Error</h3>
            <p className="text-slate-600 mb-4">{error}</p>
            <Button onClick={() => window.location.href = '/'}>
              Return to Dashboard
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-8 h-8 animate-spin rounded-full border-4 border-blue-200 border-t-blue-600 mx-auto mb-4"></div>
          <p className="text-slate-600">Loading users...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 p-4 md:p-8">
      <div className="max-w-7xl mx-auto space-y-8">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <h1 className="text-3xl font-bold bg-gradient-to-r from-slate-900 to-blue-800 bg-clip-text text-transparent">
              User Management
            </h1>
            <p className="text-slate-600 mt-2">
              Assign roles and manage government users
            </p>
          </div>
          <div className="flex gap-3">
            <Badge className="bg-blue-100 text-blue-800">
              <Users className="w-3 h-3 mr-1" />
              {users.length} Total Users
            </Badge>
            <Badge className="bg-green-100 text-green-800">
              <Shield className="w-3 h-3 mr-1" />
              {users.filter(u => u.is_government).length} Government
            </Badge>
          </div>
        </div>

        <Card className="bg-white/80 backdrop-blur-sm border-slate-200">
            <CardContent className="p-4">
                <div className="relative">
                    <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                    <Input
                        placeholder="Search by email..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="pl-10"
                    />
                </div>
            </CardContent>
        </Card>
        
        {error && (
          <Alert className="border-red-200 bg-red-50">
            <AlertCircle className="h-4 w-4 text-red-600" />
            <AlertDescription className="text-red-800">
              {error}
            </AlertDescription>
          </Alert>
        )}

        <div className="grid gap-4">
          {filteredUsers.map((user) => (
            <Card key={user.id} className="bg-white/80 backdrop-blur-sm border-slate-200 hover:shadow-lg transition-all duration-200">
              <CardContent className="p-6">
                <div className="grid md:grid-cols-12 gap-4 items-center">
                  <div className="md:col-span-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-gradient-to-r from-slate-200 to-slate-300 rounded-full flex items-center justify-center">
                        <UserIcon className="w-5 h-5 text-slate-600" />
                      </div>
                      <div>
                        <h3 className="font-semibold text-slate-900">{user.full_name}</h3>
                        <p className="text-sm text-slate-600">{user.email}</p>
                      </div>
                    </div>
                  </div>

                  <div className="md:col-span-2">
                    {getRoleBadge(user)}
                  </div>

                  <div className="md:col-span-4">
                    {user.is_government && (
                      <div className="space-y-1">
                        {user.department && (
                          <div className="text-sm text-slate-600">
                            <strong>Dept:</strong> {user.department.replace('_', ' ')}
                          </div>
                        )}
                        {user.designation && (
                          <div className="text-sm text-slate-600">
                            <strong>Position:</strong> {user.designation}
                          </div>
                        )}
                        {user.government_role === 'field_officer' && (
                          <>
                            {user.assigned_pincodes && user.assigned_pincodes.length > 0 && (
                              <div className="text-sm text-slate-600">
                                <strong>Pincodes:</strong> {user.assigned_pincodes.join(', ')}
                              </div>
                            )}
                            {user.assigned_categories && user.assigned_categories.length > 0 && (
                              <div className="text-sm text-slate-600">
                                <strong>Categories:</strong> {user.assigned_categories.join(', ')}
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="md:col-span-2 text-right">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => openEditDialog(user)}
                    >
                      <Edit className="w-4 h-4 mr-2" />
                      Edit
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}

          {filteredUsers.length === 0 && (
            <Card className="bg-white/80 backdrop-blur-sm border-slate-200">
              <CardContent className="p-12 text-center">
                <Users className="w-12 h-12 mx-auto text-slate-400 mb-4" />
                <h3 className="text-lg font-semibold text-slate-900 mb-2">No Users Found</h3>
                <p className="text-slate-600">
                  {users.length > 0 && searchTerm ? "No users match your search criteria." : "Users will appear here once they sign up for the app."}
                </p>
              </CardContent>
            </Card>
          )}
        </div>

        <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
          <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Edit User Role</DialogTitle>
              <DialogDescription>
                Assign government roles and permissions to users. Full name cannot be edited here.
              </DialogDescription>
            </DialogHeader>

            {selectedUser && (
              <div className="space-y-6 pt-4">
                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="is_government"
                    checked={editFormData.is_government}
                    onCheckedChange={(checked) => handleFormChange('is_government', checked)}
                  />
                  <Label htmlFor="is_government" className="font-medium">
                    Grant Government Access
                  </Label>
                </div>

                {editFormData.is_government && (
                  <div className="space-y-6 border-t pt-6">
                    <div>
                      <Label htmlFor="government_role">Government Role *</Label>
                      <Select
                        value={editFormData.government_role}
                        onValueChange={(value) => handleFormChange('government_role', value)}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select role" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="admin">Admin</SelectItem>
                          <SelectItem value="field_officer">Field Officer</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="grid md:grid-cols-2 gap-4">
                      <div>
                        <Label htmlFor="department">Department</Label>
                        <Select
                          value={editFormData.department}
                          onValueChange={(value) => handleFormChange('department', value)}
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="Select department" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="roads_highways">Roads & Highways</SelectItem>
                            <SelectItem value="municipal_corp">Municipal Corporation</SelectItem>
                            <SelectItem value="traffic_police">Traffic Police</SelectItem>
                            <SelectItem value="public_works">Public Works</SelectItem>
                            <SelectItem value="admin">Administration</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      <div>
                        <Label htmlFor="designation">Designation</Label>
                        <Input
                          id="designation"
                          value={editFormData.designation}
                          onChange={(e) => handleFormChange('designation', e.target.value)}
                          placeholder="e.g., Senior Engineer"
                        />
                      </div>
                    </div>

                    {editFormData.government_role === 'field_officer' && (
                      <>
                        <div>
                          <Label htmlFor="assigned_pincodes">Assigned Pincodes *</Label>
                          <Textarea
                            id="assigned_pincodes"
                            value={editFormData.assigned_pincodes_raw_input}
                            onChange={(e) => handlePincodesChange(e.target.value)}
                            placeholder="e.g., 560001, 560002, 560003"
                            className="h-20"
                          />
                          <p className="text-sm text-slate-600 mt-1">
                            Enter multiple pincodes separated by commas or spaces.
                          </p>
                        </div>

                        <div>
                          <Label>Assigned Issue Categories *</Label>
                          <p className="text-sm text-slate-600 mb-2">Select the types of issues this officer will handle:</p>
                          <div className="grid grid-cols-2 gap-3 mt-2 max-h-40 overflow-y-auto border rounded p-3">
                            {ISSUE_CATEGORIES.map((category) => (
                              <div key={category.value} className="flex items-center space-x-2">
                                <Checkbox
                                  id={category.value}
                                  checked={editFormData.assigned_categories.includes(category.value)}
                                  onCheckedChange={(checked) => handleCategoryChange(category.value, checked)}
                                />
                                <Label htmlFor={category.value} className="text-sm">
                                  {category.label}
                                </Label>
                              </div>
                            ))}
                          </div>
                        </div>
                      </>
                    )}
                  </div>
                )}
              </div>
            )}

            <DialogFooter>
              <Button variant="outline" onClick={() => setIsEditDialogOpen(false)}>
                Cancel
              </Button>
              <Button onClick={handleSaveChanges} disabled={isSaving}>
                {isSaving ? (
                  <>
                    <div className="w-4 h-4 mr-2 animate-spin rounded-full border-2 border-white border-t-transparent" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4 mr-2" />
                    Save Changes
                  </>
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}
import React, { useState, useEffect } from 'react';
import {
  Box,
  Card,
  Typography,
  TextField,
  Button,
  Grid,
  MenuItem,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Chip,
  Avatar,
  Skeleton,
  Alert,
  InputAdornment,
  IconButton,
} from '@mui/material';
import { Search, RefreshCw, Users, GraduationCap, ClipboardCheck, Ban, Check, X, Clock3, Building2 } from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { colors } from '../../theme/theme';
import adminService from '../../services/adminService';
import { useAuth } from '../../context/AuthContext';

export const UserDirectoryPage = () => {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [toast, setToast] = useState(null);
  const [toggleTarget, setToggleTarget] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [pendingUserId, setPendingUserId] = useState(null);
  const { user: currentUser } = useAuth();

  const fetchUsers = async () => {
    setLoading(true);
    setLoadError('');
    try {
      const res = await adminService.getUsers();
      setUsers(res.data);
      setLoadError('');
    } catch (error) {
      setLoadError(error.response?.data?.message || 'Could not load the user directory.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleRoleChange = async (userId, newRole) => {
    const priorUser = users.find((item) => item.id === userId);
    if (!priorUser || priorUser.role === newRole || isSelf(priorUser)) return;
    setPendingUserId(userId);
    try {
      const response = await adminService.updateUserRole(userId, newRole);
      const savedRole = response.data?.role || newRole;
      setUsers((prev) =>
        prev.map((u) => (u.id === userId ? { ...u, role: savedRole } : u))
      );
      setToast({ type: 'success', text: 'User role updated.' });
    } catch (error) {
      setToast({ type: 'error', text: error.response?.data?.message || 'Failed to update user role.' });
    } finally {
      setPendingUserId(null);
    }
  };

  const handleApprovalChange = async (account, approvalStatus) => {
    setPendingUserId(account.id);
    try {
      const response = await adminService.setAccountApproval(account.id, approvalStatus);
      const saved = response.data || response;
      setUsers((prev) => prev.map((item) => item.id === account.id ? { ...item, approvalStatus: saved.approvalStatus || approvalStatus, verified: saved.verified ?? item.verified } : item));
      setToast({ type: 'success', text: `${account.name}'s account was ${approvalStatus}.` });
    } catch (error) {
      setToast({ type: 'error', text: error.response?.data?.message || 'Could not update account approval.' });
    } finally {
      setPendingUserId(null);
    }
  };

  const handleStatusToggleConfirm = async () => {
    if (!toggleTarget) return;
    setPendingUserId(toggleTarget.id);
    try {
      const response = await adminService.toggleUserStatus(toggleTarget.id);
      const savedStatus = response.data?.status || (toggleTarget.status === 'active' ? 'suspended' : 'active');
      setUsers((prev) =>
        prev.map((u) =>
          u.id === toggleTarget.id
            ? { ...u, status: savedStatus }
            : u
        )
      );
      setToast({
        type: 'success',
        text: `User "${toggleTarget.name}" is now ${savedStatus}.`,
      });
      setToggleTarget(null);
    } catch (error) {
      setToast({ type: 'error', text: error.response?.data?.message || 'Status update failed.' });
      setToggleTarget(null);
    } finally {
      setPendingUserId(null);
    }
  };

  const isSelf = (account) => Boolean(account && (
    (currentUser?.id && account.id === currentUser.id)
    || (currentUser?._id && account.id === currentUser._id)
    || (currentUser?.email && account.email?.toLowerCase() === currentUser.email.toLowerCase())
  ));

  const activeAdminCount = users.filter((account) => account.role === 'admin' && account.status === 'active').length;
  const reviewCount = users.filter((account) => account.role !== 'admin' && account.verified && account.approvalStatus === 'pending').length;
  const studentCount = users.filter((account) => account.role === 'student').length;
  const suspendedCount = users.filter((account) => account.status === 'suspended').length;
  const filteredUsers = users.filter((u) => {
    const query = search.trim().toLowerCase();
    const matchesSearch = [u.name, u.email, u.department].some((value) => String(value || '').toLowerCase().includes(query));
    const matchesRole = roleFilter === 'ALL' || u.role === roleFilter;
    const matchesStatus = statusFilter === 'ALL' || u.status === statusFilter;
    return matchesSearch && matchesRole && matchesStatus;
  });

  if (loading) {
    return (
      <Box>
        <PageHeader title="User Directory & Access Control" subtitle="Loading platform credentials..." />
        <Skeleton variant="rounded" height={400} sx={{ borderRadius: 2 }} />
      </Box>
    );
  }

  if (loadError && !users.length) return <Box><PageHeader title="User Directory & Access Control" subtitle="Manage accounts and platform access." /><Alert severity="error" action={<Button color="inherit" size="small" onClick={fetchUsers}>Try again</Button>}>{loadError}</Alert></Box>;

  return (
    <Box>
      <PageHeader
        title="User Directory & Access Control"
        subtitle="Review registrations, manage account roles, and control platform access."
        action={<Button variant="outlined" startIcon={<RefreshCw size={16} />} onClick={fetchUsers} disabled={loading || Boolean(pendingUserId)} sx={{ borderRadius: 2, px: 2 }}>Refresh</Button>}
      />

      {loadError && <Alert severity="error" sx={{ mb: 3 }} action={<Button color="inherit" size="small" onClick={fetchUsers}>Retry</Button>}>{loadError}</Alert>}

      {toast && (
        <Alert
          severity={toast.type}
          onClose={() => setToast(null)}
          sx={{ mb: 3, borderRadius: 1.5, fontSize: '0.84375rem' }}
        >
          {toast.text}
        </Alert>
      )}

      <Grid container spacing={2} sx={{ mb: 2.5 }}>
        {[
          { label: 'Total accounts', value: users.length, Icon: Users, tone: '#5146ad', tint: '#f0effb' },
          { label: 'Students', value: studentCount, Icon: GraduationCap, tone: '#26795d', tint: '#eaf6f0' },
          { label: 'Awaiting review', value: reviewCount, Icon: ClipboardCheck, tone: '#b26c13', tint: '#fff4df' },
          { label: 'Suspended', value: suspendedCount, Icon: Ban, tone: '#bd4b4b', tint: '#fff0ef' },
        ].map(({ label, value, Icon, tone, tint }) => (
          <Grid item xs={6} md={3} key={label}>
            <Card sx={{ p: 2, display: 'flex', alignItems: 'center', gap: 1.5, borderRadius: 2.5, border: '1px solid', borderColor: 'rgba(78,65,171,.11)', boxShadow: '0 5px 18px rgba(38,31,83,.035)' }}>
              <Box sx={{ width: 42, height: 42, flexShrink: 0, borderRadius: 2, display: 'grid', placeItems: 'center', bgcolor: tint, color: tone }}><Icon size={19} /></Box>
              <Box sx={{ minWidth: 0 }}>
                <Typography sx={{ fontSize: '1.25rem', fontWeight: 750, lineHeight: 1.1, color: colors.ink }}>{value}</Typography>
                <Typography variant="caption" sx={{ color: colors.inkSecondary, whiteSpace: 'nowrap' }}>{label}</Typography>
              </Box>
            </Card>
          </Grid>
        ))}
      </Grid>

      {/* Search and filters */}
      <Card sx={{ p: { xs: 1.5, sm: 2 }, mb: 2.5, borderRadius: 2.5, border: '1px solid', borderColor: 'rgba(78,65,171,.11)', boxShadow: '0 5px 18px rgba(38,31,83,.035)' }}>
        <Grid container spacing={1.5} alignItems="center">
          <Grid item xs={12} md={6}>
            <TextField
              fullWidth
              size="small"
              placeholder="Search by name, email, college, or department"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <Search size={16} color={colors.inkTertiary} />
                  </InputAdornment>
                ),
              }}
              sx={{ '& .MuiOutlinedInput-root': { borderRadius: 1.75, bgcolor: '#fff' } }}
            />
          </Grid>

          <Grid item xs={12} sm={6} md={2.5}>
            <TextField
              select
              fullWidth
              size="small"
              label="Filter by Role"
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              sx={{ '& .MuiOutlinedInput-root': { borderRadius: 1.75, bgcolor: '#fff' } }}
            >
              <MenuItem value="ALL">All roles</MenuItem>
              <MenuItem value="student">Student</MenuItem>
              <MenuItem value="coordinator">Placement Coordinator</MenuItem>
              <MenuItem value="mentor">Career Mentor</MenuItem>
              <MenuItem value="admin">Administrator</MenuItem>
            </TextField>
          </Grid>

          <Grid item xs={12} sm={6} md={2.5}>
            <TextField select fullWidth size="small" label="Account status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} sx={{ '& .MuiOutlinedInput-root': { borderRadius: 1.75, bgcolor: '#fff' } }}>
              <MenuItem value="ALL">All statuses</MenuItem>
              <MenuItem value="active">Active</MenuItem>
              <MenuItem value="suspended">Suspended</MenuItem>
            </TextField>
          </Grid>

          <Grid item xs={12} md={1} sx={{ textAlign: { md: 'right' } }}>
            <Typography variant="caption" sx={{ color: colors.inkSecondary, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
              {filteredUsers.length} of {users.length}
            </Typography>
          </Grid>
        </Grid>
      </Card>

      {/* Table */}
      <Card sx={{ borderRadius: 2.5, border: '1px solid', borderColor: 'rgba(78,65,171,.11)', overflow: 'hidden', boxShadow: '0 8px 28px rgba(38,31,83,.045)' }}>
        <TableContainer>
          <Table sx={{ minWidth: 960 }}>
            <TableHead sx={{ bgcolor: '#f8f7fc' }}>
              <TableRow sx={{ '& th': { color: colors.inkSecondary, fontSize: '.68rem', fontWeight: 750, letterSpacing: '.065em', borderBottomColor: 'rgba(78,65,171,.12)', py: 1.6 } }}>
                <TableCell sx={{ width: '25%' }}>ACCOUNT</TableCell>
                <TableCell sx={{ width: '23%' }}>COLLEGE / DEPARTMENT</TableCell>
                <TableCell sx={{ width: '16%' }}>ROLE</TableCell>
                <TableCell sx={{ width: '16%' }}>ACCESS STATUS</TableCell>
                <TableCell sx={{ width: '11%' }}>LAST ACTIVE</TableCell>
                <TableCell align="right" sx={{ width: '9%' }}>ACTIONS</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {filteredUsers.length === 0 && <TableRow><TableCell colSpan={6} align="center" sx={{ py: 7 }}><Box sx={{ color: colors.inkTertiary }}><Users size={28} /><Typography sx={{ mt: 1, color: colors.inkSecondary, fontWeight: 600 }}>No accounts found</Typography><Typography variant="caption" sx={{ color: colors.inkTertiary }}>Try changing the search text or filters.</Typography></Box></TableCell></TableRow>}
              {filteredUsers.map((u) => {
                const self = isSelf(u);
                const lastActiveAdmin = u.role === 'admin' && u.status === 'active' && activeAdminCount <= 1;
                const protectedAccount = self || lastActiveAdmin;
                return (
                <TableRow key={u.id} hover sx={{ '& td': { borderBottomColor: 'rgba(78,65,171,.09)', py: 1.7 }, '&:last-child td': { borderBottom: 0 } }}>
                  <TableCell>
                    <Box sx={{ display: 'flex', gap: 1.25, alignItems: 'center', minWidth: 220 }}>
                      <Avatar sx={{ width: 40, height: 40, fontSize: '.84rem', fontWeight: 700, bgcolor: u.role === 'admin' ? '#e9e6fb' : '#f1eff9', color: u.role === 'admin' ? colors.accent : '#625a83', border: '1px solid rgba(78,65,171,.12)' }}>{(u.name || 'U').split(/\s+/).map((part) => part[0]).join('').slice(0, 2).toUpperCase()}</Avatar>
                      <Box sx={{ minWidth: 0 }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: .75, flexWrap: 'wrap' }}>
                          <Typography variant="body2" sx={{ fontWeight: 700, color: colors.ink }}>{u.name}</Typography>
                          {self && <Chip size="small" label="You" sx={{ height: 19, fontSize: '.62rem', fontWeight: 700, bgcolor: '#f0effb', color: colors.accent }} />}
                        </Box>
                        <Typography variant="caption" sx={{ display: 'block', color: colors.inkSecondary, overflowWrap: 'anywhere' }}>{u.email}</Typography>
                      </Box>
                    </Box>
                  </TableCell>
                  <TableCell>
                    <Box sx={{ display: 'flex', gap: .8, alignItems: 'flex-start' }}>
                      <Building2 size={15} color={colors.inkTertiary} style={{ marginTop: 3, flexShrink: 0 }} />
                      <Typography variant="body2" sx={{ color: colors.inkSecondary, fontSize: '.78rem', lineHeight: 1.5 }}>{u.department || 'College details not added'}</Typography>
                    </Box>
                  </TableCell>
                  <TableCell>
                    {u.role === 'admin' ? <Chip label="Administrator" size="small" sx={{ bgcolor: '#efedfa', color: colors.accent, fontWeight: 700 }} /> : <TextField
                      select
                      size="small"
                      value={u.role}
                      onChange={(e) => handleRoleChange(u.id, e.target.value)}
                      disabled={protectedAccount || pendingUserId === u.id}
                      inputProps={{ 'aria-label': `Access role for ${u.name}` }}
                      sx={{
                        minWidth: 150,
                        '& .MuiOutlinedInput-root': { borderRadius: 1.5, bgcolor: '#fff' },
                        '& .MuiOutlinedInput-input': {
                          fontSize: '0.75rem',
                          py: '4px',
                        },
                      }}
                    >
                      <MenuItem value="student">Student</MenuItem>
                      <MenuItem value="coordinator">Coordinator</MenuItem>
                      <MenuItem value="mentor">Mentor</MenuItem>
                    </TextField>}
                    {lastActiveAdmin && <Typography variant="caption" sx={{ display: 'block', mt: 0.5, color: colors.inkSecondary }}>Last active administrator is protected.</Typography>}
                  </TableCell>
                  <TableCell>
                    <Box>
                      <Chip label={u.status === 'active' ? 'Active' : 'Suspended'} size="small" sx={{ height: 23, fontWeight: 700, bgcolor: u.status === 'active' ? '#eaf6f0' : '#fff0ef', color: u.status === 'active' ? '#26795d' : '#bd4b4b', border: '1px solid', borderColor: u.status === 'active' ? '#cce8d9' : '#f3cecb' }} />
                      <Typography variant="caption" sx={{ display: 'flex', alignItems: 'center', gap: .45, mt: .55, color: !u.verified ? '#b26c13' : u.approvalStatus === 'approved' ? colors.inkSecondary : u.approvalStatus === 'rejected' ? '#bd4b4b' : '#b26c13' }}>
                        {!u.verified ? <><Clock3 size={12} /> Email not verified</> : u.approvalStatus === 'approved' ? 'Email verified · Approved' : u.approvalStatus === 'rejected' ? 'Registration rejected' : <><Clock3 size={12} /> Awaiting review</>}
                      </Typography>
                    </Box>
                  </TableCell>
                  <TableCell>
                    <Typography variant="body2" sx={{ color: colors.inkSecondary, fontSize: '.78rem', whiteSpace: 'nowrap' }}>{u.lastLogin}</Typography>
                    <Typography variant="caption" sx={{ color: colors.inkTertiary }}>Joined {u.registeredAt}</Typography>
                  </TableCell>
                  <TableCell align="right">
                    {u.role !== 'admin' && u.approvalStatus !== 'approved' && (
                      <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: .5, mb: .6 }}>
                        <Button size="small" variant="contained" startIcon={<Check size={14} />} onClick={() => handleApprovalChange(u, 'approved')} disabled={!u.verified || pendingUserId === u.id} sx={{ textTransform: 'none', fontWeight: 700, borderRadius: 1.5, px: 1.1, minWidth: 0 }} title={!u.verified ? 'The user must verify their email first.' : 'Approve account'}>Approve</Button>
                        <IconButton size="small" aria-label={`Reject ${u.name}`} onClick={() => handleApprovalChange(u, 'rejected')} disabled={pendingUserId === u.id} sx={{ border: '1px solid #f0d4d1', borderRadius: 1.5, color: '#bd4b4b' }} title="Reject registration"><X size={16} /></IconButton>
                      </Box>
                    )}
                    <Button
                      size="small"
                      variant="outlined"
                      color={u.status === 'active' ? 'secondary' : 'primary'}
                      onClick={() => setToggleTarget(u)}
                      disabled={protectedAccount || pendingUserId === u.id}
                      title={self ? 'You cannot change your own account access.' : lastActiveAdmin ? 'The last active administrator is protected.' : undefined}
                      sx={{ fontSize: '0.72rem', py: .45, px: 1.25, borderRadius: 1.5, textTransform: 'none', fontWeight: 650 }}
                    >
                      {u.status === 'active' ? 'Suspend' : 'Reactivate'}
                    </Button>
                  </TableCell>
                </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableContainer>
      </Card>

      {/* Confirmation Modal */}
      <ConfirmDialog
        open={Boolean(toggleTarget)}
        title={toggleTarget?.status === 'active' ? 'Suspend user access?' : 'Reactivate user access?'}
        message={`Are you sure you want to change access status for "${toggleTarget?.name}" (${toggleTarget?.email})?`}
        confirmLabel={toggleTarget?.status === 'active' ? 'Suspend Account' : 'Reactivate Account'}
        isDestructive={toggleTarget?.status === 'active'}
        onConfirm={handleStatusToggleConfirm}
        onClose={() => setToggleTarget(null)}
        loading={Boolean(pendingUserId && pendingUserId === toggleTarget?.id)}
      />
    </Box>
  );
};

export default UserDirectoryPage;

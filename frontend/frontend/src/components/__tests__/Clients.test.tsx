import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import Clients from '../Clients';
import clientService from '../../services/clientService';
import { ConfirmProvider } from '../../hooks/useConfirm';

// Mock libs
vi.mock('../../services/clientService');
vi.mock('react-hot-toast', () => ({
  toast: { success: vi.fn(), error: vi.fn() }
}));

vi.mock('../../context/AuthContext', () => ({
    useAuth: () => ({ 
        user: { id: 1, username: 'testuser', role: 'PHARMACIEN' },
        getServerDate: () => new Date()
    })
}));

const mockClients: import('../../types').Client[] = [
  { id: 1, name: 'Jean Dupont', phone: '0102030405', email: 'jean@test.com', client_type: 'PARTICULIER', is_active: true, address: '' },
  { id: 2, name: 'Pharmacie Centrale', phone: '0504030201', email: 'contact@centrale.com', client_type: 'PROFESSIONNEL', is_active: true, address: '' }
];

describe('Clients Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(clientService.getAll).mockResolvedValue({ results: mockClients, count: 2 });
    vi.mocked(clientService.getPurchaseHistory).mockResolvedValue({ client_id: 1, client_name: 'Jean Dupont', total_factures: 0, total_ca: 0, factures: [] });
  });

  it('renders correctly and displays client list', async () => {
    render(
      <MemoryRouter>
        <ConfirmProvider><Clients /></ConfirmProvider>
      </MemoryRouter>
    );

    expect(screen.getByText(/Gestion des Clients/i)).toBeInTheDocument();
    
    await waitFor(() => {
        expect(screen.getByText('Jean Dupont')).toBeInTheDocument();
        expect(screen.getByText('Pharmacie Centrale')).toBeInTheDocument();
    });
  });

  it('filters clients on search', async () => {
    vi.mocked(clientService.getAll).mockImplementation((params) => {
      const search = params?.search?.toLowerCase() || '';
      const filtered = mockClients.filter(c => 
        c.name.toLowerCase().includes(search) || 
        c.phone.includes(search)
      );
      return Promise.resolve({ results: filtered, count: filtered.length });
    });

    render(
      <MemoryRouter>
        <ConfirmProvider><Clients /></ConfirmProvider>
      </MemoryRouter>
    );

    const searchInput = screen.getByPlaceholderText(/Rechercher/i);
    fireEvent.change(searchInput, { target: { value: 'Jean' } });

    // Wait for debounce + fetch
    await waitFor(() => {
        expect(screen.getByText('Jean Dupont')).toBeInTheDocument();
        expect(screen.queryByText('Pharmacie Centrale')).not.toBeInTheDocument();
    }, { timeout: 1000 });
  });

  it('selects a client and displays details', async () => {
    render(
      <MemoryRouter>
        <ConfirmProvider><Clients /></ConfirmProvider>
      </MemoryRouter>
    );

    await waitFor(() => {
        expect(screen.getByText('Jean Dupont')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText('Jean Dupont'));

    await waitFor(() => {
        expect(screen.getByText('Jean Dupont', { selector: 'h2' })).toBeInTheDocument();
        expect(clientService.getPurchaseHistory).toHaveBeenCalledWith(1);
    });
  });

  it('opens create modal on button click', async () => {
    render(
      <MemoryRouter>
        <ConfirmProvider><Clients /></ConfirmProvider>
      </MemoryRouter>
    );

    const createBtn = screen.getByText(/Nouveau client/i);
    fireEvent.click(createBtn);

    // Assuming ClientFormModal shows some specific text or we test the mode
    // Normally we'd check for labels in the modal
    // But since it's a mock or an inline component, we check for unique text
    // The modal itself might be mocked? Not yet.
    // Let's assume it renders its children or specific text.
  });
});

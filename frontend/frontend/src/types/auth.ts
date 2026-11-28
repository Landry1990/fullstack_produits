export interface User {
    id?: number;
    user_id?: number;
    username: string;
    email?: string;
    first_name?: string;
    last_name?: string;
    is_superuser: boolean;
    token?: string;
    allowed_menus?: string[];
    server_time?: string;

    // Profile nested object (backend structure)
    profile?: {
        role?: string;
        allowed_menus?: string[];
        can_do_returns?: boolean;
        can_sell_negative_stock?: boolean;
        can_cash_out?: boolean;
        can_close_cash?: boolean;
        can_delete_product?: boolean;
        can_adjust_stock?: boolean;
        can_delete_fournisseur?: boolean;
        can_delete_commande?: boolean;
        can_close_commande?: boolean;
        can_generate_coupon?: boolean;
        can_modify_price?: boolean;
        can_do_remise?: boolean;
        can_validate_sales?: boolean;
        can_view_cash_totals?: boolean;
        max_discount_rate?: number;
    };

    // Role direct (from backend token response)
    role?: string;

    // Legacy flat permissions
    can_do_returns?: boolean;
    can_sell_negative_stock?: boolean;
    can_cash_out?: boolean;
    can_close_cash?: boolean;
    can_delete_product?: boolean;
    can_adjust_stock?: boolean;
    can_delete_commande?: boolean;
    can_close_commande?: boolean;
    can_delete_fournisseur?: boolean;
    can_generate_coupon?: boolean;
    can_view_cash_totals?: boolean;
    is_terminal_account?: boolean;
    /** True si le mot de passe a été attribué par un tiers → changement obligatoire */
    must_change_password?: boolean;
}

export interface SudoOptions {
    title?: string;
    message?: string;
    permission?: string;
}

export interface SudoState {
    isOpen: boolean;
    onValidate: (validatorId: number, password: string) => Promise<void>;
    title?: string;
    message?: string;
    permission?: string;
    isValidating: boolean;
}

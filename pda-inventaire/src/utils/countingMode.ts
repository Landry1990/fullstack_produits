export function initialCountQuantity({ blindCounting = false, theoretical, leaveBlank = false, rapid = false }: {
    blindCounting?: boolean;
    theoretical: number;
    leaveBlank?: boolean;
    rapid?: boolean;
}): string {
    if (blindCounting || leaveBlank) return '';
    return rapid ? '1' : String(theoretical);
}

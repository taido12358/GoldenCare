import PayOS from '@payos/node'

let _payos: InstanceType<typeof PayOS> | null = null

function getPayOS(): InstanceType<typeof PayOS> {
  if (!_payos) {
    const clientId    = process.env.PAYOS_CLIENT_ID    ?? ''
    const apiKey      = process.env.PAYOS_API_KEY      ?? ''
    const checksumKey = process.env.PAYOS_CHECKSUM_KEY ?? ''
    if (!clientId || !apiKey || !checksumKey) {
      throw new Error('PayOS credentials chưa được cấu hình (PAYOS_CLIENT_ID, PAYOS_API_KEY, PAYOS_CHECKSUM_KEY).')
    }
    _payos = new PayOS(clientId, apiKey, checksumKey)
  }
  return _payos
}

export interface CreateLinkParams {
  orderCode: number
  amount: number
  description: string
  returnUrl: string
  cancelUrl: string
}

// Subset của WebhookDataType từ @payos/node — chỉ những field ta dùng
export interface WebhookData {
  orderCode: number
  status?: string
  amount: number
  description: string
  paymentLinkId: string
  code: string
}

export async function createPaymentLink(params: CreateLinkParams): Promise<{ checkoutUrl: string }> {
  const res = await getPayOS().createPaymentLink(params)
  return { checkoutUrl: res.checkoutUrl }
}

export function verifyWebhookData(body: object): WebhookData {
  const payos = getPayOS()
  return payos.verifyPaymentWebhookData(
    body as Parameters<typeof payos.verifyPaymentWebhookData>[0]
  ) as WebhookData
}

// Place at: src/services/deliveryService.js
import axios from "axios";
import env from "../config/env";

// DIGITAL_API_URL already ends in "/api".
const SHIPMENTS = "/shipments";
const PARTNERS = "/DeliveryPartners";

const http = axios.create({ baseURL: env.DIGITAL_API_URL });
http.interceptors.request.use((config) => {
  const token = localStorage.getItem("accessToken");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

const unwrap = (res) => res.data?.Data ?? res.data?.data ?? res.data;
const asList = (p) => {
  const list = p?.items ?? p?.Items ?? p?.Partners ?? p?.partners ?? p;
  return Array.isArray(list) ? list : list && typeof list === "object" ? [list] : [];
};

export function errMsg(err, fallback = "Something went wrong.") {
  const d = err?.response?.data;
  if (typeof d === "string" && d) return d;
  const firstValidation = d?.errors && Object.values(d.errors).flat()[0];
  const fromApi = d?.error || d?.message || d?.Message || firstValidation || d?.title;
  if (fromApi) return fromApi;
  return err?.response ? fallback : err?.message || fallback;
}

export function mapPartner(p) {
  return {
    id: p.Id ?? p.id,
    name: p.PartnerName ?? p.partnerName ?? "",
    baseUrl: p.BaseUrl ?? p.baseUrl ?? "",
    clientName: p.ClientName ?? p.clientName ?? "",
    pickupLocation: p.PickupLocation ?? p.pickupLocation ?? "",
    otherdetails: p.Otherdetails ?? p.otherdetails ?? "",
    isActive: p.IsActive ?? p.isActive ?? false,
    hasToken: p.HasToken ?? p.hasToken ?? false,
  };
}

export function mapShipment(s) {
  return {
    id: s.Id ?? s.id,
    orderId: s.OrderId ?? s.orderId,
    orderNumber: s.OrderNumber ?? s.orderNumber ?? "",
    partnerId: s.PartnerId ?? s.partnerId,
    partnerName: s.PartnerName ?? s.partnerName ?? "",
    awb: s.AWBNumber ?? s.awbNumber ?? s.awbnumber ?? s.awb ?? "",
    status: s.Status ?? s.status ?? "",
    paymentMode: s.PaymentMode ?? s.paymentMode ?? "",
    codAmount: s.CODAmount ?? s.codAmount ?? 0,
    createdOn: s.CreatedOn ?? s.createdOn,
    modifiedOn: s.ModifiedOn ?? s.modifiedOn,
    failureReason: s.FailureReason ?? s.failureReason ?? "",
  };
}

const deliveryService = {
  // ---- partners ----
  listPartners: async () =>
    asList(unwrap(await http.get(`${PARTNERS}/Getpartner`))).map(mapPartner),
  savePartner: async (id, body) =>
    mapPartner(unwrap(id
      ? await http.put(`${PARTNERS}/Update/${id}`, body)
      : await http.post(`${PARTNERS}/Create`, body))),
  schedulePickup: async (partnerId, body) =>
    unwrap(await http.post(`${PARTNERS}/Pickup/${partnerId}/pickups`, body)),

  // ---- shipments ----
  listShipments: async (orderId) => asList(unwrap(await http.get(`${SHIPMENTS}/order/${orderId}`))).map(mapShipment),
  createShipment: async (orderId, partnerId) =>
    mapShipment(unwrap(await http.post(SHIPMENTS, null, { params: { orderId, partnerId } }))),
  cancelShipment: async (shipmentId) => unwrap(await http.post(`${SHIPMENTS}/${shipmentId}/cancel`)),
  reconcile: async (shipmentId) => mapShipment(unwrap(await http.post(`${SHIPMENTS}/${shipmentId}/reconcile`))),
  track: async (shipmentId) => unwrap(await http.get(`${SHIPMENTS}/${shipmentId}/track`)),
  label: async (shipmentId) => unwrap(await http.get(`${SHIPMENTS}/${shipmentId}/label`)),
};

export default deliveryService;
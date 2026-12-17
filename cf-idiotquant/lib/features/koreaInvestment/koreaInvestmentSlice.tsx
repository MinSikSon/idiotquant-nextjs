import { PayloadAction } from "@reduxjs/toolkit";
import { createAppSlice } from "@/lib/createAppSlice";
import { registerCookie } from "@/lib/utils/cookies";
import {
  getInquireBalanceApi,
  postTokenApi,
  postApprovalKeyApi,
  postOrderCash,
  getInquirePrice,
  getInquireDailyItemChartPrice,
  getBalanceSheet,
  getIncomeStatement,
  getSearchStockInfo,
  getInquireBalanceRlzPl,
  getInquireNccsApi,
  getInquireCcnlApi,
  type OrderQuery,
} from "./koreaInvestmentAPI";


const koreaInvestmentErrorCode = {
  "0": "정상",
  "1": "유효하지 않은 token"
} as const;

type ApiState = "init" | "req" | "pending" | "fulfilled" | "rejected";

export interface KoreaInvestmentApproval {
  state: ApiState;
  approval_key: string;
}

export interface KoreaInvestmentToken {
  state: Extract<ApiState, "init" | "req" | "pending" | "fulfilled" | "rejected">;
  access_token: string;
  access_token_token_expired: string;
  token_type: string;
  expires_in: number;
}

interface KoreaInvestmentBalanceStockInfo {
  bfdy_buy_qty: string;
  bfdy_cprs_icdc: string;
  bfdy_sll_qty: string;
  evlu_amt: string;
  evlu_erng_rt: string;
  evlu_pfls_amt: string;
  evlu_pfls_rt: string;
  expd_dt: string;
  fltt_rt: string;
  grta_rt_name: string;
  hldg_qty: string;
  item_mgna_rt_name: string;
  loan_amt: string;
  loan_dt: string;
  ord_psbl_qty: string;
  pchs_amt: string;
  pchs_avg_pric: string;
  pdno: string;
  prdt_name: string;
  prpr: string;
  sbst_pric: string;
  stck_loan_unpr: string;
  stln_slng_chgs: string;
  thdt_buyqty: string;
  thdt_sll_qty: string;
  trad_dvsn_name: string;
}

interface KoreaInvestmentBalanceOutput2 {
  asst_icdc_amt: string;
  asst_icdc_erng_rt: string;
  bfdy_buy_amt: string;
  bfdy_sll_amt: string;
  bfdy_tlex_amt: string;
  bfdy_tot_asst_evlu_amt: string;
  cma_evlu_amt: string;
  d2_auto_rdpt_amt: string;
  dnca_tot_amt: string;
  evlu_amt_smtl_amt: string;
  evlu_pfls_smtl_amt: string;
  fncg_gld_auto_rdpt_yn: string;
  nass_amt: string;
  nxdy_auto_rdpt_amt: string;
  nxdy_excc_amt: string;
  pchs_amt_smtl_amt: string;
  prvs_rcdl_excc_amt: string;
  scts_evlu_amt: string;
  thdt_buy_amt: string;
  thdt_sll_amt: string;
  thdt_tlex_amt: string;
  tot_evlu_amt: string;
  tot_loan_amt: string;
  tot_stln_slng_chgs: string;
}

export interface KoreaInvestmentBalance {
  state: ApiState;
  ctx_area_fk100: string;
  ctx_area_nk100: string;
  msg1: string;
  msg_cd: string;
  output1: KoreaInvestmentBalanceStockInfo[];
  output2: KoreaInvestmentBalanceOutput2[];
  rt_cd: string;
}

interface KoreaInvestmentOrderCashOutput {
  KRX_FWDG_ORD_ORGNO: string;
  ODNO: string;
  ORD_TMD: string;
}

export interface KoreaInvestmentOrderCash {
  state: Extract<ApiState, "init" | "req" | "pending" | "fulfilled" | "rejected">;
  error: any;
  rt_cd: string;
  msg_cd: string;
  msg1: string;
  output: KoreaInvestmentOrderCashOutput;
}

interface KoreaInvestmentSearchStockInfoOutput {
  pdno: string;
  prdt_type_cd: string;
  mket_id_cd: string;
  scty_grp_id_cd: string;
  excg_dvsn_cd: string;
  setl_mmdd: string;
  lstg_stqt: string;
  lstg_cptl_amt: string;
  cpta: string;
  papr: string;
  issu_pric: string;
  kospi200_item_yn: string;
  scts_mket_lstg_dt: string;
  scts_mket_lstg_abol_dt: string;
  kosdaq_mket_lstg_dt: string;
  kosdaq_mket_lstg_abol_dt: string;
  frbd_mket_lstg_dt: string;
  frbd_mket_lstg_abol_dt: string;
  reits_kind_cd: string;
  etf_dvsn_cd: string;
  oilf_fund_yn: string;
  idx_bztp_lcls_cd: string;
  idx_bztp_mcls_cd: string;
  idx_bztp_scls_cd: string;
  stck_kind_cd: string;
  mfnd_opng_dt: string;
  mfnd_end_dt: string;
  dpsi_erlm_cncl_dt: string;
  etf_cu_qty: string;
  prdt_name: string;
  prdt_name120: string;
  prdt_abrv_name: string;
  std_pdno: string;
  prdt_eng_name: string;
  prdt_eng_name120: string;
  prdt_eng_abrv_name: string;
  dpsi_aptm_erlm_yn: string;
  etf_txtn_type_cd: string;
  etf_type_cd: string;
  lstg_abol_dt: string;
  nwst_odst_dvsn_cd: string;
  sbst_pric: string;
  thco_sbst_pric: string;
  thco_sbst_pric_chng_dt: string;
  tr_stop_yn: string;
  admn_item_yn: string;
  thdt_clpr: string;
  bfdy_clpr: string;
  clpr_chng_dt: string;
  std_idst_clsf_cd: string;
  std_idst_clsf_cd_name: string;
  idx_bztp_lcls_cd_name: string;
  idx_bztp_mcls_cd_name: string;
  idx_bztp_scls_cd_name: string;
  ocr_no: string;
  crfd_item_yn: string;
  elec_scty_yn: string;
  issu_istt_cd: string;
  etf_chas_erng_rt_dbnb: string;
  etf_etn_ivst_heed_item_yn: string;
  stln_int_rt_dvsn_cd: string;
  frnr_psnl_lmt_rt: string;
  lstg_rqsr_issu_istt_cd: string;
  lstg_rqsr_item_cd: string;
  trst_istt_issu_istt_cd: string;
  cptt_trad_tr_psbl_yn: string;
  nxt_tr_stop_yn: string;
}

interface KoreaInvestmentInquirePriceOutput {
  iscd_stat_cls_code: string;
  marg_rate: string;
  rprs_mrkt_kor_name: string;
  bstp_kor_isnm: string;
  temp_stop_yn: string;
  oprc_rang_cont_yn: string;
  clpr_rang_cont_yn: string;
  crdt_able_yn: string;
  grmn_rate_cls_code: string;
  elw_pblc_yn: string;
  stck_prpr: string;
  prdy_vrss: string;
  prdy_vrss_sign: string;
  prdy_ctrt: string;
  acml_tr_pbmn: string;
  acml_vol: string;
  prdy_vrss_vol_rate: string;
  stck_oprc: string;
  stck_hgpr: string;
  stck_lwpr: string;
  stck_mxpr: string;
  stck_llam: string;
  stck_sdpr: string;
  wghn_avrg_stck_prc: string;
  hts_frgn_ehrt: string;
  frgn_ntby_qty: string;
  pgtr_ntby_qty: string;
  pvt_scnd_dmrs_prc: string;
  pvt_frst_dmrs_prc: string;
  pvt_pont_val: string;
  pvt_frst_dmsp_prc: string;
  pvt_scnd_dmsp_prc: string;
  dmrs_val: string;
  dmsp_val: string;
  cpfn: string;
  rstc_wdth_prc: string;
  stck_fcam: string;
  stck_sspr: string;
  aspr_unit: string;
  hts_deal_qty_unit_val: string;
  lstn_stcn: string;
  hts_avls: string;
  per: string;
  pbr: string;
  stac_month: string;
  vol_tnrt: string;
  eps: string;
  bps: string;
  d250_hgpr: string;
  d250_hgpr_date: string;
  d250_hgpr_vrss_prpr_rate: string;
  d250_lwpr: string;
  d250_lwpr_date: string;
  d250_lwpr_vrss_prpr_rate: string;
  stck_dryy_hgpr: string;
  dryy_hgpr_vrss_prpr_rate: string;
  dryy_hgpr_date: string;
  stck_dryy_lwpr: string;
  dryy_lwpr_vrss_prpr_rate: string;
  dryy_lwpr_date: string;
  w52_hgpr: string;
  w52_hgpr_vrss_prpr_ctrt: string;
  w52_hgpr_date: string;
  w52_lwpr: string;
  w52_lwpr_vrss_prpr_ctrt: string;
  w52_lwpr_date: string;
  whol_loan_rmnd_rate: string;
  ssts_yn: string;
  stck_shrn_iscd: string;
  fcam_cnnm: string;
  cpfn_cnnm: string;
  frgn_hldn_qty: string;
  vi_cls_code: string;
  ovtm_vi_cls_code: string;
  last_ssts_cntg_qty: string;
  invt_caful_yn: string;
  mrkt_warn_cls_code: string;
  short_over_yn: string;
  sltr_yn: string;
}

export interface KoreaInvestmentSearchStockInfo {
  state: ApiState;
  rt_cd: string;
  msg_cd: string;
  msg1: string;
  output: KoreaInvestmentSearchStockInfoOutput;
}

export interface KoreaInvestmentInquirePrice {
  state: ApiState;
  rt_cd: string;
  msg_cd: string;
  msg1: string;
  output: KoreaInvestmentInquirePriceOutput;
}

interface KoreaInvestmentInqureDailyItemChartPriceOutput1 {
  acml_tr_pbmn: string;
  acml_vol: string;
  askp: string;
  bidp: string;
  cpfn: string;
  eps: string;
  hts_avls: string;
  hts_kor_isnm: string;
  itewhol_loan_rmnd_ratem_name: string;
  lstn_stcn: string;
  pbr: string;
  per: string;
  prdy_ctrt: string;
  prdy_vol: string;
  prdy_vrss: string;
  prdy_vrss_sign: string;
  prdy_vrss_vol: string;
  stck_fcam: string;
  stck_hgpr: string;
  stck_llam: string;
  stck_lwpr: string;
  stck_mxpr: string;
  stck_oprc: string;
  stck_prdy_clpr: string;
  stck_prdy_hgpr: string;
  stck_prdy_lwpr: string;
  stck_prdy_oprc: string;
  stck_prpr: string;
  stck_shrn_iscd: string;
  vol_tnrt: string;
}

interface KoreaInvestmentInqureDailyItemChartPriceOutput2 {
  acml_tr_pbmn: string;
  acml_vol: string;
  flng_cls_code: string;
  lstn_stcn: string;
  mod_yn: string;
  prdy_vrss: string;
  prdy_vrss_sign: string;
  prtt_rate: string;
  revl_issu_reas: string;
  stck_bsop_date: string;
  stck_clpr: string;
  stck_hgpr: string;
  stck_lwpr: string;
  stck_oprc: string;
}

export interface KoreaInvestmentInquireDailyItemChartPrice {
  state: Extract<ApiState, "init" | "req" | "pending" | "fulfilled" | "rejected">;
  rt_cd: string;
  msg_cd: string;
  msg1: string;
  output1: KoreaInvestmentInqureDailyItemChartPriceOutput1;
  output2: KoreaInvestmentInqureDailyItemChartPriceOutput2[];
}

interface KoreaInvestmentBalanceSheetOutput {
  stac_yymm: string;
  cras: string;
  fxas: string;
  total_aset: string;
  flow_lblt: string;
  fix_lblt: string;
  total_lblt: string;
  cpfn: string;
  cfp_surp: string;
  prfi_surp: string;
  total_cptl: string;
}

export interface KoreaInvestmentBalanceSheet {
  state: Extract<ApiState, "init" | "req" | "pending" | "fulfilled" | "rejected">;
  rt_cd: string;
  msg_cd: string;
  msg1: string;
  output: KoreaInvestmentBalanceSheetOutput[];
}

interface KoreaInvestmentIncomeStatementOutput {
  stac_yymm: string;
  sale_account: string;
  sale_cost: string;
  sale_totl_prfi: string;
  depr_cost: string;
  sell_mang: string;
  bsop_prti: string;
  bsop_non_ernn: string;
  bsop_non_expn: string;
  op_prfi: string;
  spec_prfi: string;
  spec_loss: string;
  thtr_ntin: string;
}

export interface KoreaInvestmentIncomeStatement {
  state: Extract<ApiState, "init" | "req" | "pending" | "fulfilled" | "rejected">;
  rt_cd: string;
  msg_cd: string;
  msg1: string;
  output: KoreaInvestmentIncomeStatementOutput[];
  annualOutput?: KoreaInvestmentIncomeStatementOutput[];
  frequency?: "annual" | "quarterly";
}

export interface KiInquireBalanceRlzPlResponseBodyOutput1 {
  pdno: string;
  prdt_name: string;
  trad_dvsn_name: string;
  bfdy_buy_qty: string;
  bfdy_sll_qty: string;
  thdt_buyqty: string;
  thdt_sll_qty: string;
  hldg_qty: string;
  ord_psbl_qty: string;
  pchs_avg_pric: string;
  pchs_amt: string;
  prpr: string;
  evlu_amt: string;
  evlu_pfls_amt: string;
  evlu_pfls_rt: string;
  evlu_erng_rt: string;
  loan_dt: string;
  loan_amt: string;
  stln_slng_chgs: string;
  expd_dt: string;
  stck_loan_unpr: string;
  bfdy_cprs_icdc: string;
  fltt_rt: string;
}

export interface KiInquireBalanceRlzPlResponseBodyOutput2 {
  dnca_tot_amt: string;
  nxdy_excc_amt: string;
  prvs_rcdl_excc_amt: string;
  cma_evlu_amt: string;
  bfdy_buy_amt: string;
  thdt_buy_amt: string;
  nxdy_auto_rdpt_amt: string;
  bfdy_sll_amt: string;
  thdt_sll_amt: string;
  d2_auto_rdpt_amt: string;
  bfdy_tlex_amt: string;
  thdt_tlex_amt: string;
  tot_loan_amt: string;
  scts_evlu_amt: string;
  tot_evlu_amt: string;
  nass_amt: string;
  fncg_gld_auto_rdpt_yn: string;
  pchs_amt_smtl_amt: string;
  evlu_amt_smtl_amt: string;
  evlu_pfls_smtl_amt: string;
  tot_stln_slng_chgs: string;
  bfdy_tot_asst_evlu_amt: string;
  asst_icdc_amt: string;
  asst_icdc_erng_rt: string;
  rlzt_pfls: string;
  rlzt_erng_rt: string;
  real_evlu_pfls: string;
  real_evlu_pfls_erng_rt: string;
}

export interface KiInquireBalanceRlzPlResponseBody {
  state: ApiState;
  rt_cd: string;
  msg_cd: string;
  msg1: string;
  output1: KiInquireBalanceRlzPlResponseBodyOutput1[];
  output2: KiInquireBalanceRlzPlResponseBodyOutput2[];
}
export interface KoreaInvestmentInquireCcnlOutput {
  ord_gno: string;
  odno: string;
  orgn_odno: string;
  ord_dvsn_name: string;
  pdno: string;
  prdt_name: string;
  rvse_cncl_dvsn_name: string;
  ord_qty: string;
  ord_unpr: string;
  tot_ccld_qty: string;
  tot_ccld_amt: string;
  ccld_nyqty: string;
  not_ccld_qty: string;
  rmnd_qty: string;
  ccld_unpr: string;
  ccld_time: string;
}

export interface KoreaInvestmentInquireCcnl {
  orderQuery?: OrderQuery;
  state: ApiState;
  error: any;
  rt_cd: string;
  msg_cd: string;
  msg1: string;
  output: KoreaInvestmentInquireCcnlOutput[];
}

export interface KoreaInvestmentInquireNccs {
  orderQuery?: OrderQuery;
  state: ApiState;
  error: any;
  rt_cd: string;
  msg_cd: string;
  msg1: string;
  output: KoreaInvestmentInquireCcnlOutput[];
}

interface KoreaInvestmentInfo {
    accountRequests: Record<string, string>;
  state: "init"
  | "fulfilled"
  | "get-rejected"
  | "loading"
  | "loaded"
  | "rejected"
  | "approval"
  | "token"
  | "inquire-balance"
  | "order-cash"
  | "inquire-price"
  | "inquire-daily-itemchartprice"
  | "balance-sheet"
  | "income-statement"
  | "inquire-kr-ccnl"
  | "inquire-kr-nccs";
  id: string;
  nickName: string;
  koreaInvestmentApproval: KoreaInvestmentApproval;
  koreaInvestmentToken: KoreaInvestmentToken;
  koreaInvestmentBalance: KoreaInvestmentBalance;
  koreaInvestmentOrderCash: KoreaInvestmentOrderCash;
  koreaInvestmentSearchStockInfo: KoreaInvestmentSearchStockInfo;
  koreaInvestmentInquirePrice: KoreaInvestmentInquirePrice;
  koreaInvestmentInquireDailyItemChartPrice: KoreaInvestmentInquireDailyItemChartPrice;
  koreaInvestmentBalanceSheet: KoreaInvestmentBalanceSheet;
  koreaInvestmentIncomeStatement: KoreaInvestmentIncomeStatement;
  kiInquireBalanceRlzPlResponseBody: KiInquireBalanceRlzPlResponseBody;
  koreaInvestmentInquireKrCcnl: KoreaInvestmentInquireCcnl;
  koreaInvestmentInquireKrNccs: KoreaInvestmentInquireNccs;
}

const initialState: KoreaInvestmentInfo = {
    accountRequests: {},
  state: "init",
  id: "",
  nickName: "",
  koreaInvestmentApproval: { state: "init", approval_key: "" },
  koreaInvestmentToken: {
    state: "init",
    access_token: "",
    access_token_token_expired: "",
    token_type: "",
    expires_in: 0
  },
  koreaInvestmentBalance: {
    state: "init",
    ctx_area_fk100: "",
    ctx_area_nk100: "",
    msg1: "",
    msg_cd: "",
    output1: [],
    output2: [],
    rt_cd: ""
  },
  koreaInvestmentOrderCash: {
    state: "init",
    error: "",
    rt_cd: "",
    msg_cd: "",
    msg1: "",
    output: { KRX_FWDG_ORD_ORGNO: "", ODNO: "", ORD_TMD: "" }
  },
  koreaInvestmentSearchStockInfo: {
    state: "init",
    rt_cd: "",
    msg_cd: "",
    msg1: "",
    output: {
      pdno: "", prdt_type_cd: "", mket_id_cd: "", scty_grp_id_cd: "", excg_dvsn_cd: "",
      setl_mmdd: "", lstg_stqt: "", lstg_cptl_amt: "", cpta: "", papr: "", issu_pric: "",
      kospi200_item_yn: "", scts_mket_lstg_dt: "", scts_mket_lstg_abol_dt: "", kosdaq_mket_lstg_dt: "",
      kosdaq_mket_lstg_abol_dt: "", frbd_mket_lstg_dt: "", frbd_mket_lstg_abol_dt: "", reits_kind_cd: "",
      etf_dvsn_cd: "", oilf_fund_yn: "", idx_bztp_lcls_cd: "", idx_bztp_mcls_cd: "", idx_bztp_scls_cd: "",
      stck_kind_cd: "", mfnd_opng_dt: "", mfnd_end_dt: "", dpsi_erlm_cncl_dt: "", etf_cu_qty: "",
      prdt_name: "", prdt_name120: "", prdt_abrv_name: "", std_pdno: "", prdt_eng_name: "",
      prdt_eng_name120: "", prdt_eng_abrv_name: "", dpsi_aptm_erlm_yn: "", etf_txtn_type_cd: "",
      etf_type_cd: "", lstg_abol_dt: "", nwst_odst_dvsn_cd: "", sbst_pric: "", thco_sbst_pric: "",
      thco_sbst_pric_chng_dt: "", tr_stop_yn: "", admn_item_yn: "", thdt_clpr: "", bfdy_clpr: "",
      clpr_chng_dt: "", std_idst_clsf_cd: "", std_idst_clsf_cd_name: "", idx_bztp_lcls_cd_name: "",
      idx_bztp_mcls_cd_name: "", idx_bztp_scls_cd_name: "", ocr_no: "", crfd_item_yn: "",
      elec_scty_yn: "", issu_istt_cd: "", etf_chas_erng_rt_dbnb: "", etf_etn_ivst_heed_item_yn: "",
      stln_int_rt_dvsn_cd: "", frnr_psnl_lmt_rt: "", lstg_rqsr_issu_istt_cd: "", lstg_rqsr_item_cd: "",
      trst_istt_issu_istt_cd: "", cptt_trad_tr_psbl_yn: "", nxt_tr_stop_yn: ""
    }
  },
  koreaInvestmentInquirePrice: {
    state: "init",
    rt_cd: "",
    msg_cd: "",
    msg1: "",
    output: {
      iscd_stat_cls_code: "", marg_rate: "", rprs_mrkt_kor_name: "", bstp_kor_isnm: "",
      temp_stop_yn: "", oprc_rang_cont_yn: "", clpr_rang_cont_yn: "", crdt_able_yn: "",
      grmn_rate_cls_code: "", elw_pblc_yn: "", stck_prpr: "", prdy_vrss: "", prdy_vrss_sign: "",
      prdy_ctrt: "", acml_tr_pbmn: "", acml_vol: "", prdy_vrss_vol_rate: "", stck_oprc: "",
      stck_hgpr: "", stck_lwpr: "", stck_mxpr: "", stck_llam: "", stck_sdpr: "",
      wghn_avrg_stck_prc: "", hts_frgn_ehrt: "", frgn_ntby_qty: "", pgtr_ntby_qty: "",
      pvt_scnd_dmrs_prc: "", pvt_frst_dmrs_prc: "", pvt_pont_val: "", pvt_frst_dmsp_prc: "",
      pvt_scnd_dmsp_prc: "", dmrs_val: "", dmsp_val: "", cpfn: "", rstc_wdth_prc: "",
      stck_fcam: "", stck_sspr: "", aspr_unit: "", hts_deal_qty_unit_val: "", lstn_stcn: "",
      hts_avls: "", per: "", pbr: "", stac_month: "", vol_tnrt: "", eps: "", bps: "",
      d250_hgpr: "", d250_hgpr_date: "", d250_hgpr_vrss_prpr_rate: "", d250_lwpr: "",
      d250_lwpr_date: "", d250_lwpr_vrss_prpr_rate: "", stck_dryy_hgpr: "",
      dryy_hgpr_vrss_prpr_rate: "", dryy_hgpr_date: "", stck_dryy_lwpr: "",
      dryy_lwpr_vrss_prpr_rate: "", dryy_lwpr_date: "", w52_hgpr: "", w52_hgpr_vrss_prpr_ctrt: "",
      w52_hgpr_date: "", w52_lwpr: "", w52_lwpr_vrss_prpr_ctrt: "", w52_lwpr_date: "",
      whol_loan_rmnd_rate: "", ssts_yn: "", stck_shrn_iscd: "", fcam_cnnm: "", cpfn_cnnm: "",
      frgn_hldn_qty: "", vi_cls_code: "", ovtm_vi_cls_code: "", last_ssts_cntg_qty: "",
      invt_caful_yn: "", mrkt_warn_cls_code: "", short_over_yn: "", sltr_yn: ""
    }
  },
  koreaInvestmentInquireDailyItemChartPrice: {
    state: "init",
    rt_cd: "",
    msg_cd: "",
    msg1: "",
    output1: {
      acml_tr_pbmn: "", acml_vol: "", askp: "", bidp: "", cpfn: "", eps: "", hts_avls: "",
      hts_kor_isnm: "", itewhol_loan_rmnd_ratem_name: "", lstn_stcn: "", pbr: "", per: "",
      prdy_ctrt: "", prdy_vol: "", prdy_vrss: "", prdy_vrss_sign: "", prdy_vrss_vol: "",
      stck_fcam: "", stck_hgpr: "", stck_llam: "", stck_lwpr: "", stck_mxpr: "", stck_oprc: "",
      stck_prdy_clpr: "", stck_prdy_hgpr: "", stck_prdy_lwpr: "", stck_prdy_oprc: "",
      stck_prpr: "", stck_shrn_iscd: "", vol_tnrt: ""
    },
    output2: []
  },
  koreaInvestmentBalanceSheet: { state: "init", rt_cd: "", msg_cd: "", msg1: "", output: [] },
  koreaInvestmentIncomeStatement: { state: "init", rt_cd: "", msg_cd: "", msg1: "", output: [] },
  kiInquireBalanceRlzPlResponseBody: { state: "init", rt_cd: "", msg_cd: "", msg1: "", output1: [], output2: [] },
  koreaInvestmentInquireKrCcnl: {
    state: "init",
    error: null,
    rt_cd: "",
    msg_cd: "",
    msg1: "",
    output: []
  },
  koreaInvestmentInquireKrNccs: {
    state: "init",
    error: null,
    rt_cd: "",
    msg_cd: "",
    msg1: "",
    output: []
  },
};


export const koreaInvestmentSlice = createAppSlice({
  name: "koreaInvestment",
  initialState,
  reducers: (create) => ({

    reqPostApprovalKey: create.asyncThunk(
      async () => {
        const res = await postApprovalKeyApi();
        return res ?? null;
      },
      {
        pending: (state) => {
          state.koreaInvestmentApproval.state = "pending";
        },
        fulfilled: (state, action) => {
          if (action.payload) {
            state.koreaInvestmentApproval = {
              approval_key: action.payload.approval_key,
              state: "fulfilled"
            };
            state.state = "approval";
          }
        },
        rejected: (state) => {
          state.koreaInvestmentApproval.state = "rejected";
        }
      }
    ),

    // 종목 조회 결과 초기화 (stale data 방지)
    resetKrStockData: create.reducer((state) => {
      state.koreaInvestmentInquirePrice.state = "init";
      state.koreaInvestmentInquireDailyItemChartPrice.state = "init";
      state.koreaInvestmentBalanceSheet.state = "init";
      state.koreaInvestmentIncomeStatement.state = "init";
    }),

    // 로컬 스토리지/쿠키 동기화용 동기 리듀서
    setKoreaInvestmentToken: create.reducer((state, action: PayloadAction<KoreaInvestmentToken>) => {
      const json = action.payload;
      state.koreaInvestmentToken = {
        state: "fulfilled",
        access_token: json.access_token,
        access_token_token_expired: json.access_token_token_expired.replace(" ", "T"),
        token_type: json.token_type,
        expires_in: json.expires_in,
      };
      registerCookie("koreaInvestmentToken", JSON.stringify(json));
    }),

    reqPostToken: create.asyncThunk(
      async () => {
        return await postTokenApi();
      },
      {
        pending: (state) => {
          state.koreaInvestmentToken.state = "pending";
        },
        fulfilled: (state, action) => {
          const json = action.payload;
          if (json && !json.error_description) {
            state.koreaInvestmentToken = {
              state: "fulfilled",
              access_token: json.access_token,
              access_token_token_expired: json.access_token_token_expired.replace(" ", "T"),
              token_type: json.token_type,
              expires_in: json.expires_in,
            };
            registerCookie("koreaInvestmentToken", JSON.stringify(json));
            state.state = "token";
          }
        },
        rejected: (state) => {
          state.koreaInvestmentToken.state = "rejected";
        }
      }
    ),

    reqGetInquireBalance: create.asyncThunk(
      async (key: string) => {
        const result = await getInquireBalanceApi(key);
        if ((result?.rt_cd != null && String(result.rt_cd) !== "0") ||
          !Array.isArray(result?.output1) || !Array.isArray(result?.output2)) {
          throw new Error(result?.msg1 || "잔고를 불러오지 못했습니다.");
        }
        return result;
      },
      {
        pending: (state, action) => {
          state.accountRequests.reqGetInquireBalance = action.meta.requestId;
          if (state.accountRequests.reqGetInquireBalanceKey !== action.meta.arg) {
            state.koreaInvestmentBalance = { ...initialState.koreaInvestmentBalance };
          } else if (state.koreaInvestmentBalance.state === "rejected") {
            state.koreaInvestmentBalance.msg1 = "";
          }
          state.accountRequests.reqGetInquireBalanceKey = action.meta.arg;
          state.koreaInvestmentBalance.state = "pending";
        },
        fulfilled: (state, action) => {
          if (state.accountRequests.reqGetInquireBalance !== action.meta.requestId) return;
          state.koreaInvestmentBalance = {
            ...initialState.koreaInvestmentBalance,
            ...action.payload,
            state: "fulfilled"
          };
          state.state = "inquire-balance";
        },
        rejected: (state, action) => {
          if (state.accountRequests.reqGetInquireBalance !== action.meta.requestId) return;
          state.koreaInvestmentBalance.state = "rejected";
          state.koreaInvestmentBalance.msg1 = action.error.message || "잔고를 불러오지 못했습니다.";
        }
      }
    ),

    reqGetInquireBalanceRlzPl: create.asyncThunk(
      async (key?: string) => {
        return await getInquireBalanceRlzPl(key);
      },
      {
        pending: (state) => {
          state.kiInquireBalanceRlzPlResponseBody.state = "pending";
        },
        fulfilled: (state, action) => {
          if (action.payload?.output !== undefined) {
            state.kiInquireBalanceRlzPlResponseBody = {
              ...state.kiInquireBalanceRlzPlResponseBody,
              ...action.payload,
              state: "fulfilled"
            };
            state.state = "income-statement";
          }
        },
        rejected: (state) => {
          state.kiInquireBalanceRlzPlResponseBody.state = "rejected";
        }
      }
    ),

    reqPostOrderCash: create.asyncThunk<
      any, // 성공 시 반환 타입 (필요시 구체적인 타입 지정 가능)
      {
        PDNO: string;
        buyOrSell: string;
        excg_cd: string;
        price: string;
        qty: string;
        kakaoId: string;
      },
      { rejectValue: string }
    >(
      async ({ PDNO, buyOrSell, excg_cd, price, qty, kakaoId }, { rejectWithValue }) => {
        try {
          const response = await postOrderCash({ PDNO, buyOrSell, excg_cd, price, qty, kakaoId });

          if (response && response.rt_cd && response.rt_cd !== "0") {
            return rejectWithValue(response.msg1 || "주문 처리 중 증권사 내부 에러 발생");
          }

          return response;
        } catch (error: any) {
          return rejectWithValue(error.message || "주문 API 프록시 통신 실패");
        }
      },
      {
        pending: (state) => {
          state.koreaInvestmentOrderCash.state = "pending";
          state.koreaInvestmentOrderCash.error = null;
        },
        fulfilled: (state, action) => {
          state.state = "order-cash";
          state.koreaInvestmentOrderCash = {
            ...state.koreaInvestmentOrderCash,
            ...action.payload,
            state: "fulfilled",
            error: null
          };
        },
        rejected: (state, action) => {
          state.koreaInvestmentOrderCash.state = "rejected";
          state.state = "get-rejected";
          state.koreaInvestmentOrderCash.error = action.payload || "알 수 없는 주문 에러";
        }
      }
    ),

    reqGetSearchStockInfo: create.asyncThunk(
      async ({ PDNO }: { PDNO: string }) => {
        return await getSearchStockInfo(PDNO);
      },
      {
        pending: (state) => {
          state.koreaInvestmentSearchStockInfo.state = "pending";
        },
        fulfilled: (state, action) => {
          if (action.payload?.output !== undefined) {
            state.koreaInvestmentSearchStockInfo = {
              ...state.koreaInvestmentSearchStockInfo,
              ...action.payload,
              state: "fulfilled"
            };
            state.state = "inquire-price";
          }
        },
        rejected: (state) => {
          state.koreaInvestmentSearchStockInfo.state = "rejected";
        }
      }
    ),

    reqGetInquirePrice: create.asyncThunk(
      async ({ PDNO }: { PDNO: string }) => {
        return await getInquirePrice(PDNO);
      },
      {
        pending: (state) => {
          state.koreaInvestmentInquirePrice.state = "pending";
        },
        fulfilled: (state, action) => {
          if (action.payload?.output !== undefined) {
            state.koreaInvestmentInquirePrice = {
              ...state.koreaInvestmentInquirePrice,
              ...action.payload,
              state: "fulfilled"
            };
            state.state = "inquire-price";
          }
        },
        rejected: (state) => {
          state.koreaInvestmentInquirePrice.state = "rejected";
        }
      }
    ),

    reqGetInquireDailyItemChartPrice: create.asyncThunk(
      async ({ PDNO, FID_INPUT_DATE_1, FID_INPUT_DATE_2 }: { PDNO: string; FID_INPUT_DATE_1: string; FID_INPUT_DATE_2: string }) => {
        return await getInquireDailyItemChartPrice(PDNO, FID_INPUT_DATE_1, FID_INPUT_DATE_2);
      },
      {
        pending: (state) => {
          // 버그 수정: 오동작하던 OrderCash 타겟팅을 자기 자신인 InquireDailyItemChartPrice 상태 변경으로 교정했습니다.
          state.koreaInvestmentInquireDailyItemChartPrice.state = "pending";
        },
        fulfilled: (state, action) => {
          state.koreaInvestmentInquireDailyItemChartPrice = {
            ...state.koreaInvestmentInquireDailyItemChartPrice,
            ...action.payload,
            state: "fulfilled"
          };
          state.state = "inquire-daily-itemchartprice";
        },
        rejected: (state) => {
          state.koreaInvestmentInquireDailyItemChartPrice.state = "rejected";
        }
      }
    ),

    reqGetBalanceSheet: create.asyncThunk(
      async ({ PDNO }: { PDNO: string }) => {
        const result = await getBalanceSheet(PDNO);
        if (result?.success === false || (result?.rt_cd !== undefined && result.rt_cd !== "0") || !Array.isArray(result?.output)) {
          throw new Error(result?.msg1 || result?.error || "재무 정보를 불러오지 못했습니다.");
        }
        return result;
      },
      {
        pending: (state) => {
          state.koreaInvestmentBalanceSheet.state = "pending";
        },
        fulfilled: (state, action) => {
          if (action.payload?.["output"] !== undefined) {
            state.koreaInvestmentBalanceSheet = {
              ...state.koreaInvestmentBalanceSheet,
              ...action.payload,
              state: "fulfilled"
            };
            state.state = "balance-sheet";
          }
        },
        rejected: (state) => {
          state.koreaInvestmentBalanceSheet.state = "rejected";
        }
      }
    ),

    reqGetIncomeStatement: create.asyncThunk(
      async ({ PDNO }: { PDNO: string }) => {
        const result = await getIncomeStatement(PDNO);
        if (result?.success === false || (result?.rt_cd !== undefined && result.rt_cd !== "0") || !Array.isArray(result?.output)) {
          throw new Error(result?.msg1 || result?.error || "재무 정보를 불러오지 못했습니다.");
        }
        return result;
      },
      {
        pending: (state) => {
          state.koreaInvestmentIncomeStatement.state = "pending";
        },
        fulfilled: (state, action) => {
          if (action.payload?.["output"] !== undefined) {
            state.koreaInvestmentIncomeStatement = {
              ...state.koreaInvestmentIncomeStatement,
              ...action.payload,
              state: "fulfilled"
            };
            state.state = "income-statement";
          }
        },
        rejected: (state) => {
          state.koreaInvestmentIncomeStatement.state = "rejected";
        }
      }
    ),
    reqGetInquireCcnl: create.asyncThunk<any, { DV?: string, kakaoId?: string }, { rejectValue: string; fulfilledMeta: { orderQuery: OrderQuery } }>(
      async (params, { rejectWithValue, fulfillWithValue }) => {
        const requestedAt = Date.now();
        try {
          const response = await getInquireCcnlApi(params?.DV, params?.kakaoId);
          if (response?.rt_cd != null && String(response.rt_cd) !== "0") {
            return rejectWithValue(response.msg1 || "체결 내역 조회 실패 (증권사 오류)");
          }
          if (!Array.isArray(response?.output)) {
            return rejectWithValue("주문 내역 응답 형식이 올바르지 않습니다.");
          }
          return fulfillWithValue(response, { orderQuery: { accountKey: params?.kakaoId, requestedAt, retrievedAt: Date.now() } });
        } catch (error: any) {
          return rejectWithValue(error.message || "체결 내역 네트워크 통신 실패");
        }
      },
      {
        pending: (state, action) => {
          state.accountRequests.reqGetInquireCcnl = action.meta.requestId;
          if (state.koreaInvestmentInquireKrCcnl.orderQuery?.accountKey !== action.meta.arg?.kakaoId) {
            state.koreaInvestmentInquireKrCcnl = { ...initialState.koreaInvestmentInquireKrCcnl };
          }
          state.koreaInvestmentInquireKrCcnl.state = "pending";
          state.koreaInvestmentInquireKrCcnl.error = null;
        },
        fulfilled: (state, action) => {
            if (state.accountRequests.reqGetInquireCcnl !== action.meta.requestId) return;
          state.state = "inquire-kr-ccnl";
          state.koreaInvestmentInquireKrCcnl = {
            ...state.koreaInvestmentInquireKrCcnl,
            ...action.payload,
            orderQuery: action.meta.orderQuery,
            state: "fulfilled",
            error: null
          };
        },
        rejected: (state, action) => {
            if (state.accountRequests.reqGetInquireCcnl !== action.meta.requestId) return;
          state.koreaInvestmentInquireKrCcnl.state = "rejected";
          state.koreaInvestmentInquireKrCcnl.error = action.payload || "알 수 없는 에러";
        }
      }
    ),

    reqGetInquireNccs: create.asyncThunk<any, { DV?: string, kakaoId?: string }, { rejectValue: string; fulfilledMeta: { orderQuery: OrderQuery } }>(
      async (params, { rejectWithValue, fulfillWithValue }) => {
        const requestedAt = Date.now();
        try {
          const response = await getInquireNccsApi(params?.DV, params?.kakaoId);
          if (response?.rt_cd != null && String(response.rt_cd) !== "0") {
            return rejectWithValue(response.msg1 || "미체결 내역 조회 실패 (증권사 오류)");
          }
          if (!Array.isArray(response?.output)) {
            return rejectWithValue("주문 내역 응답 형식이 올바르지 않습니다.");
          }
          return fulfillWithValue(response, { orderQuery: { accountKey: params?.kakaoId, requestedAt, retrievedAt: Date.now() } });
        } catch (error: any) {
          return rejectWithValue(error.message || "미체결 내역 네트워크 통신 실패");
        }
      },
      {
        pending: (state, action) => {
          state.accountRequests.reqGetInquireNccs = action.meta.requestId;
          if (state.koreaInvestmentInquireKrNccs.orderQuery?.accountKey !== action.meta.arg?.kakaoId) {
            state.koreaInvestmentInquireKrNccs = { ...initialState.koreaInvestmentInquireKrNccs };
          }
          state.koreaInvestmentInquireKrNccs.state = "pending";
          state.koreaInvestmentInquireKrNccs.error = null;
        },
        fulfilled: (state, action) => {
            if (state.accountRequests.reqGetInquireNccs !== action.meta.requestId) return;
          state.state = "inquire-kr-nccs";
          state.koreaInvestmentInquireKrNccs = {
            ...state.koreaInvestmentInquireKrNccs,
            ...action.payload,
            orderQuery: action.meta.orderQuery,
            state: "fulfilled",
            error: null
          };
        },
        rejected: (state, action) => {
            if (state.accountRequests.reqGetInquireNccs !== action.meta.requestId) return;
          state.koreaInvestmentInquireKrNccs.state = "rejected";
          state.koreaInvestmentInquireKrNccs.error = action.payload || "알 수 없는 에러";
        }
      }
    )
  }),

  selectors: {
    getKoreaInvestmentApproval: (state) => state.koreaInvestmentApproval,
    getKoreaInvestmentToken: (state) => state.koreaInvestmentToken,
    getKoreaInvestmentBalance: (state) => state.koreaInvestmentBalance,
    getKoreaInvestmentSearchStockInfo: (state) => state.koreaInvestmentSearchStockInfo,
    getKoreaInvestmentInquirePrice: (state) => state.koreaInvestmentInquirePrice,
    getKoreaInvestmentInquireDailyItemChartPrice: (state) => state.koreaInvestmentInquireDailyItemChartPrice,
    getKoreaInvestmentBalanceSheet: (state) => state.koreaInvestmentBalanceSheet,
    getKoreaInvestmentIncomeStatement: (state) => state.koreaInvestmentIncomeStatement,
    getKoreaInvestmentOrderCash: (state) => state.koreaInvestmentOrderCash,
    getKiInquireBalanceRlzPlResponseBody: (state) => state.kiInquireBalanceRlzPlResponseBody,
    getKoreaInvestmentInquireKrCcnl: (state) => state.koreaInvestmentInquireKrCcnl,
    getKoreaInvestmentInquireKrNccs: (state) => state.koreaInvestmentInquireKrNccs,
  }
});


export const {
  reqPostApprovalKey,
  reqPostToken,
  setKoreaInvestmentToken,
  reqGetInquireBalance,
  reqGetInquireBalanceRlzPl,
  reqGetSearchStockInfo,
  reqGetInquirePrice,
  reqGetInquireDailyItemChartPrice,
  reqGetBalanceSheet,
  reqGetIncomeStatement,
  reqPostOrderCash,
  reqGetInquireCcnl,
  reqGetInquireNccs,
  resetKrStockData,
} = koreaInvestmentSlice.actions;

export const {
  getKoreaInvestmentApproval,
  getKoreaInvestmentToken,
  getKoreaInvestmentBalance,
  getKiInquireBalanceRlzPlResponseBody,
  getKoreaInvestmentSearchStockInfo,
  getKoreaInvestmentInquirePrice,
  getKoreaInvestmentInquireDailyItemChartPrice,
  getKoreaInvestmentBalanceSheet,
  getKoreaInvestmentIncomeStatement,
  getKoreaInvestmentOrderCash,
  getKoreaInvestmentInquireKrCcnl,
  getKoreaInvestmentInquireKrNccs,

} = koreaInvestmentSlice.selectors;

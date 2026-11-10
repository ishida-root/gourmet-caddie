var editingInvoiceId=null;

function onInvoiceEstimateChange(){
  var isEst=!!document.getElementById('invIsEstimate').checked;
  var show=function(id,on){var el=document.getElementById(id);if(el)el.style.display=on?'':'none';};
  show('invTransportField',!isEst);
  show('invFoodField',!isEst);
  show('invCrTransportField',!isEst);
  show('invOtherField',!isEst);
  var setLabel=function(id,txt){var el=document.getElementById(id);if(el)el.textContent=txt;};
  setLabel('invPrFeeLabel',isEst?'見込みPR費（経費抜き）':'PR費');
  setLabel('invMakeFeeLabel',isEst?'見込み制作費（経費抜き）':'制作費');
  setLabel('invAdFeeLabel',isEst?'見込み広告費':'確定広告費');
  if(isEst){
    var zero=function(fid){var el=document.getElementById(fid);if(el)el.value='';};
    zero('invTransport');zero('invFood');zero('invCrTransport');zero('invOther');
    calcInvTotal();
  }
}

var invOrderId='';
function openInvoiceModal(id,opts){
  editingInvoiceId=id||null;
  invOrderId=(opts&&opts.orderId)||'';
  var titleEl=document.getElementById('invoiceModalTitle');
  if(titleEl)titleEl.textContent=id?'請求書を編集':'請求書を追加';
  /* セレクト初期化 */
  var infSel=document.getElementById('invInfId');
  infSel.innerHTML='<option value="">選択...</option>'+DB.influencers.map(function(i){return'<option value="'+i.id+'">'+esc(i.name)+(i.handle?' ('+i.handle+')':'')+'</option>';}).join('');
  var crSel=document.getElementById('invCreatorId');
  if(crSel)crSel.innerHTML='<option value="">選択...</option>'+(DB.creators||[]).slice().sort(function(a,b){return(a.crName||'').localeCompare(b.crName||'');}).map(function(c){return'<option value="'+c.id+'">'+esc(c.crName)+(c.crRealName?' ('+c.crRealName+')':'')+'</option>';}).join('');
  var storeSel=document.getElementById('invStoreId');
  storeSel.innerHTML='<option value="">選択...</option>'+DB.stores.map(function(s){return'<option value="'+s.id+'">'+esc(s.name)+'</option>';}).join('');
  /* フォームリセット */
  ['invPrFee','invTransport','invFood','invMakeFee','invCrTransport','invOther','invAdFee','invAdMonth','invBillingName','invNote'].forEach(function(fid){var el=document.getElementById(fid);if(el)el.value='';});
  var visitCountEl=document.getElementById('invVisitCount');if(visitCountEl)visitCountEl.value='1';
  if(crSel)crSel.value='';
  var adPlatEl=document.getElementById('invAdPlatform');if(adPlatEl)adPlatEl.value='Meta広告';
  /* 税区分リセット（既定：税別。税率は設定ページのTAX_RATEを使用） */
  var taxExcl=document.querySelector('input[name="invTaxKindRadio"][value="excl"]');if(taxExcl)taxExcl.checked=true;
  document.getElementById('invReceivedDate').value='';
  document.getElementById('invStatus').value='pending';
  var acctReset=document.getElementById('invAcctDate');if(acctReset)acctReset.value='';
  document.getElementById('invTotal').textContent='¥0';
  document.getElementById('invCastingId').value='';
  document.getElementById('invIsEstimate').checked=false;
  /* 費用種別をリセット（既定：インフルエンサー） */
  var typeRadio=document.querySelector('input[name="invTypeRadio"][value="influencer"]');
  if(typeRadio)typeRadio.checked=true;
  if(id){
    var inv=DB.invoices.find(function(x){return x.id===id;});
    if(inv){
      var pt=inv.payeeType||'influencer';
      var tr2=document.querySelector('input[name="invTypeRadio"][value="'+pt+'"]');
      if(tr2)tr2.checked=true;
      infSel.value=inv.infId||'';
      if(crSel)crSel.value=inv.creatorId||'';
      storeSel.value=inv.storeId||'';
      document.getElementById('invReceivedDate').value=inv.receivedDate||'';
      document.getElementById('invStatus').value=inv.status||'pending';
      var acctFill=document.getElementById('invAcctDate');if(acctFill)acctFill.value=inv.accountingSubmittedDate||'';
      document.getElementById('invPrFee').value=inv.prFee||'';
      document.getElementById('invTransport').value=inv.transport||'';
      document.getElementById('invFood').value=inv.food||'';
      if(visitCountEl)visitCountEl.value=inv.visitCount||'1';
      document.getElementById('invMakeFee').value=inv.makeFee||'';
      document.getElementById('invCrTransport').value=inv.crTransport||'';
      document.getElementById('invOther').value=inv.other||'';
      document.getElementById('invAdFee').value=inv.adFee||'';
      document.getElementById('invAdMonth').value=inv.adMonth||'';
      if(adPlatEl)adPlatEl.value=inv.adPlatform||'Meta広告';
      /* 税率0（不課税）で保存されている場合は「不課税」ボタンを、それ以外は税別/税込のボタンを選択状態にする。
         過去に8%など現在の標準税率と異なる値で保存されたデータを編集した場合、そのまま保存すると
         標準税率（TAX_RATE）で上書きされる点に注意 */
      var kind=inv.taxRate===0?'free':(inv.taxMode==='incl'?'incl':'excl');
      var tm=document.querySelector('input[name="invTaxKindRadio"][value="'+kind+'"]');if(tm)tm.checked=true;
      document.getElementById('invBillingName').value=inv.billingName||'';
      document.getElementById('invNote').value=inv.note||'';
      document.getElementById('invCastingId').value=inv.castingId||'';
      document.getElementById('invIsEstimate').checked=!!inv.isEstimate;
    }
  }
  onInvoiceTypeChange();
  onInvoiceEstimateChange();
  /* ステータス選択肢は種別確定後に再構築されるため、編集時はここで再適用 */
  if(id){
    var _inv=DB.invoices.find(function(x){return x.id===id;});
    var ss=document.getElementById('invStatus');
    if(_inv&&ss&&ss.querySelector('option[value="'+(_inv.status||'pending')+'"]'))ss.value=_inv.status||'pending';
  }
  calcInvTotal();
  /* キャスティングからの呼び出し時にプリフィル */
  if(opts){
    if(opts.infId)infSel.value=opts.infId;
    if(opts.storeId)storeSel.value=opts.storeId;
    if(opts.castingId)document.getElementById('invCastingId').value=opts.castingId;
    if(opts.isEstimate&&!id){document.getElementById('invIsEstimate').checked=true;onInvoiceEstimateChange();}
    /* PR費用をキャスティングの fee から自動入力 */
    if(opts.castingId){
      var casting=DB.castings.find(function(x){return x.id===opts.castingId;});
      if(casting&&casting.fee&&!id){
        document.getElementById('invPrFee').value=casting.fee;
        calcInvTotal();
      }
    }
  }
  /* 発注書からの仮登録：クリエイター費用（税込の報酬額・仮の費用）としてプリフィル */
  if(opts&&opts.orderId&&!id){
    var crRadio=document.querySelector('input[name="invTypeRadio"][value="creator"]');
    if(crRadio)crRadio.checked=true;
    onInvoiceTypeChange();
    if(crSel&&opts.creatorId)crSel.value=opts.creatorId;
    if(opts.storeId)storeSel.value=opts.storeId;
    document.getElementById('invMakeFee').value=opts.fee||'';
    var inclRadio=document.querySelector('input[name="invTaxKindRadio"][value="incl"]');if(inclRadio)inclRadio.checked=true;
    document.getElementById('invIsEstimate').checked=true;
    onInvoiceEstimateChange();
    document.getElementById('invNote').value=opts.note||'';
    calcInvTotal();
  }
  /* キャスティングリンク判定: リンクあり→コンテキスト表示＋セレクト非表示 */
  var castingId=document.getElementById('invCastingId').value;
  var ctxBox=document.getElementById('invCastingCtxBox');
  var infStoreRow=document.getElementById('invInfStoreRow');
  if(castingId){
    var lc=DB.castings.find(function(x){return x.id===castingId;});
    if(lc){
      var ctxLabel=document.getElementById('invCastingCtxLabel');
      if(ctxLabel)ctxLabel.textContent=storeName(lc.storeId)+' × '+infName(lc.infId);
      /* PR費用・来店人数・交通費見込み・税区分セット（新規のときのみ。編集時は請求書側に保存済みの値を優先） */
      if(!id&&lc.fee){document.getElementById('invPrFee').value=lc.fee;calcInvTotal();}
      if(!id&&lc.visitCount&&visitCountEl)visitCountEl.value=lc.visitCount;
      if(!id&&lc.transport){var invTransportEl=document.getElementById('invTransport');if(invTransportEl)invTransportEl.value=lc.transport;}
      if(!id&&lc.taxKind){var invTaxKindEl=document.querySelector('input[name="invTaxKindRadio"][value="'+lc.taxKind+'"]');if(invTaxKindEl){invTaxKindEl.checked=true;calcInvTotal();}}
      /* セレクトが非表示でも、インボイス番号表示のためにinfIdは反映しておく */
      if(lc.infId)infSel.value=lc.infId;
    }
    if(ctxBox)ctxBox.style.display='';
    if(infStoreRow)infStoreRow.style.display='none';
  }else{
    if(ctxBox)ctxBox.style.display='none';
    if(infStoreRow)infStoreRow.style.display='';
  }
  updateInvInvoiceNumberDisplay();
  checkInvFoodCap();
  openModal('invoiceModal');
}

function onInvoiceTypeChange(){
  var t=document.querySelector('input[name="invTypeRadio"]:checked');
  var val=t?t.value:'influencer';
  var hid=document.getElementById('invPayeeType');if(hid)hid.value=val;
  var isInf=val==='influencer',isCreator=val==='creator',isAd=val==='ad';
  var show=function(id,on){var el=document.getElementById(id);if(el)el.style.display=on?'':'none';};
  show('invInfField',isInf);
  show('invCreatorField',isCreator);
  show('invInfCosts',isInf);
  show('invCreatorCosts',isCreator);
  show('invAdCosts',isAd);
  show('invReceivedDateField',!isAd);
  show('invAdMonthField',isAd);
  show('invBillingNameField',!isAd);
  /* 広告費は店舗必須 */
  var req=document.getElementById('invStoreReq');if(req)req.style.display=isAd?'':'none';
  /* キャスティング文脈はインフルエンサーのみ */
  if(!isInf){var ctx=document.getElementById('invCastingCtxBox');if(ctx)ctx.style.display='none';}
  updateInvInvoiceNumberDisplay();
  checkInvFoodCap();
  /* 進捗ステータスの選択肢を方向（支払い/入金）に応じて切替 */
  var statusSel=document.getElementById('invStatus');
  if(statusSel){
    var flow=isAd?INV_FLOW_RECEIVABLE:INV_FLOW_PAYABLE;
    var cur=statusSel.value;
    statusSel.innerHTML=flow.map(function(s){return'<option value="'+s.key+'">'+s.icon+' '+s.label+'</option>';}).join('');
    if(flow.some(function(s){return s.key===cur;}))statusSel.value=cur;
  }
  calcInvTotal();
}

/* 選択中のインフルエンサーがインフルエンサー管理側に登録しているインボイス番号を表示する。
   未登録の場合は「不課税にする」ボタンで気づけるよう、税率0%への切り替えを促す */
function updateInvInvoiceNumberDisplay(){
  var row=document.getElementById('invInfInvoiceRow');
  var isInf=(document.getElementById('invPayeeType')||{}).value==='influencer';
  var infId=(document.getElementById('invInfId')||{}).value;
  if(!row)return;
  if(!isInf||!infId){row.style.display='none';return;}
  var inf=DB.influencers.find(function(x){return x.id===infId;});
  var numEl=document.getElementById('invInvoiceNumber');
  if(numEl)numEl.value=(inf&&inf.invoiceNumber)?inf.invoiceNumber:'';
  row.style.display='';
}
/* 来店人数（invVisitCount、請求書編集画面で直接入力・キャスティングに紐づく場合は
   そちらのvisitCountと相互に同期する）から、飲食代の立替上限（1人5,000円・税込5,500円）
   を超えていないか警告する（経費ミス防止のため） */
function checkInvFoodCap(){
  calcInvTotal();
  var warnEl=document.getElementById('invFoodWarning');
  var rowEl=document.getElementById('invVisitCountRow');
  if(!warnEl)return;
  var isInf=(document.getElementById('invPayeeType')||{}).value==='influencer';
  if(rowEl)rowEl.style.display=isInf?'':'none';
  if(!isInf){warnEl.style.display='none';return;}
  var visitCount=Number((document.getElementById('invVisitCount')||{}).value)||1;
  var cap=visitCount*5500;
  var food=Number((document.getElementById('invFood')||{}).value)||0;
  if(food>cap){
    warnEl.textContent='⚠ 来店人数'+visitCount+'人×5,500円＝'+cap.toLocaleString()+'円の立替上限を超えています（現在'+food.toLocaleString()+'円）';
    warnEl.style.display='';
  }else{
    warnEl.style.display='none';
  }
}
function calcInvTotal(){
  var t=document.querySelector('input[name="invTypeRadio"]:checked');
  var val=t?t.value:'influencer';
  var g=function(id){return Number(document.getElementById(id).value)||0;};
  /* 課税対象（報酬）と実費経費を分離 */
  var taxable,expense;
  if(val==='creator'){taxable=g('invMakeFee');expense=g('invCrTransport')+g('invOther');}
  else if(val==='ad'){taxable=g('invAdFee');expense=0;}
  else{taxable=g('invPrFee');expense=g('invTransport')+g('invFood');}
  /* 税区分は「税別／税込／不課税」の3択ボタンで選ぶ。不課税は税率0%、それ以外は
     設定ページのTAX_RATE（標準税率）を使う */
  var kindEl=document.querySelector('input[name="invTaxKindRadio"]:checked');
  var kind=kindEl?kindEl.value:'excl';
  var mode=kind==='incl'?'incl':'excl';
  var rate=kind==='free'?0:(TAX_RATE/100);
  var taxExcl=mode==='incl'?Math.round(taxable/(1+rate)):taxable;
  var taxIncl=mode==='incl'?taxable:Math.round(taxable*(1+rate));
  var excl=taxExcl+expense,incl=taxIncl+expense;
  var exclEl=document.getElementById('invTotalExcl');if(exclEl)exclEl.textContent='¥'+excl.toLocaleString();
  document.getElementById('invTotal').textContent='¥'+incl.toLocaleString();
  /* 店舗請求額（課税換算）：インフルエンサーへの支払いが不課税（税率0%）でも、
     店舗への請求は通常の課税取引になるため、標準税率で計算し直した参考額を表示する */
  var storeBillIncl=Math.round(taxExcl*(1+TAX_RATE/100))+expense;
  var storeBillEl=document.getElementById('invStoreBillAmount');
  if(storeBillEl)storeBillEl.textContent='¥'+storeBillIncl.toLocaleString();
}

function saveInvoice(){
  var payeeType=(document.getElementById('invPayeeType')||{}).value||'influencer';
  var storeId=document.getElementById('invStoreId').value;
  var num=function(id){return Number(document.getElementById(id).value)||0;};
  var isEdit=!!editingInvoiceId;
  var id=isEdit?editingInvoiceId:uid();
  var inv;
  if(payeeType==='ad'){
    if(!storeId){alert('店舗を選択してください');return;}
    inv={
      id:id,payeeType:'ad',
      storeId:storeId,infId:'',creatorId:'',castingId:null,
      adPlatform:document.getElementById('invAdPlatform').value,
      adMonth:document.getElementById('invAdMonth').value,
      receivedDate:'',
      status:document.getElementById('invStatus').value,
      adFee:num('invAdFee'),
      note:document.getElementById('invNote').value
    };
  }else if(payeeType==='creator'){
    var creatorId=document.getElementById('invCreatorId').value;
    if(!creatorId){alert('クリエイターを選択してください');return;}
    inv={
      id:id,payeeType:'creator',
      creatorId:creatorId,infId:'',
      storeId:storeId,castingId:null,
      receivedDate:document.getElementById('invReceivedDate').value,
      status:document.getElementById('invStatus').value,
      makeFee:num('invMakeFee'),
      crTransport:num('invCrTransport'),
      other:num('invOther'),
      note:document.getElementById('invNote').value
    };
  }else{
    var castingId=document.getElementById('invCastingId').value||null;
    var infId=document.getElementById('invInfId').value;
    /* キャスティングリンク時: castingのinfId/storeIdを補完 */
    if(castingId){
      var lc=DB.castings.find(function(x){return x.id===castingId;});
      if(lc){if(!infId)infId=lc.infId;if(!storeId)storeId=lc.storeId;}
    }
    if(!infId){alert('インフルエンサーを選択してください');return;}
    inv={
      id:id,payeeType:'influencer',
      infId:infId,
      storeId:storeId,
      castingId:castingId,
      receivedDate:document.getElementById('invReceivedDate').value,
      status:document.getElementById('invStatus').value,
      prFee:num('invPrFee'),
      transport:num('invTransport'),
      food:num('invFood'),
      visitCount:num('invVisitCount')||1,
      note:document.getElementById('invNote').value
    };
  }
  /* 進捗の変更履歴・経理申請日（既存の値を引き継ぎ、変更があれば履歴に追記） */
  var oldInv=isEdit?DB.invoices.find(function(x){return x.id===id;}):null;
  var newStatus=inv.status;
  inv.orderId=(oldInv&&oldInv.orderId)||invOrderId||'';
  inv.statusHistory=oldInv&&oldInv.statusHistory?oldInv.statusHistory.slice():[];
  inv.accountingSubmittedDate=oldInv&&oldInv.accountingSubmittedDate||'';
  inv.status=oldInv?(oldInv.status||'pending'):'';
  setInvStatus(inv,newStatus);
  var acctEl=document.getElementById('invAcctDate');
  if(acctEl&&acctEl.value!==(oldInv&&oldInv.accountingSubmittedDate||''))inv.accountingSubmittedDate=acctEl.value;
  /* 税区分・税率（全種別共通）：税別／税込／不課税の3択ボタンから決定 */
  var kindEl=document.querySelector('input[name="invTaxKindRadio"]:checked');
  var kind=kindEl?kindEl.value:'excl';
  inv.taxMode=kind==='incl'?'incl':'excl';
  inv.taxRate=kind==='free'?0:TAX_RATE;
  /* 請求書記載名（広告費以外） */
  inv.billingName=(payeeType==='ad')?'':((document.getElementById('invBillingName')||{}).value||'');
  /* 仮の費用（請求書発行前の見込み・経費抜き） */
  inv.isEstimate=!!document.getElementById('invIsEstimate').checked;
  /* インボイス登録番号：ここで入力・変更した内容はインフルエンサー管理側にも反映する
     （請求書処理のたびに毎回入力し直さなくて済むように） */
  if(payeeType==='influencer'&&inv.infId){
    var numEl=document.getElementById('invInvoiceNumber');
    var newNum=numEl?numEl.value.trim():'';
    var targetInf=DB.influencers.find(function(x){return x.id===inv.infId;});
    if(targetInf&&(targetInf.invoiceNumber||'')!==newNum){
      targetInf.invoiceNumber=newNum;
      saveItem('influencers',targetInf);
    }
  }
  /* 来店人数・交通費・税区分：ここで入力・変更した内容はキャスティング側にも反映する
     （次回以降の飲食代アラートや、キャスティング編集画面での再入力の手間を省くため） */
  if(payeeType==='influencer'&&inv.castingId){
    var targetCasting=DB.castings.find(function(x){return x.id===inv.castingId;});
    if(targetCasting){
      var invTaxKind=inv.taxRate===0?'free':(inv.taxMode==='incl'?'incl':'excl');
      var changed=false;
      if(Number(targetCasting.visitCount||0)!==inv.visitCount){targetCasting.visitCount=inv.visitCount;changed=true;}
      if(Number(targetCasting.transport||0)!==Number(inv.transport||0)){targetCasting.transport=inv.transport;changed=true;}
      if((targetCasting.taxKind||'excl')!==invTaxKind){targetCasting.taxKind=invTaxKind;changed=true;}
      if(changed)saveItem('castings',targetCasting);
    }
  }
  if(!DB.invoices)DB.invoices=[];
  if(isEdit){
    var idx=DB.invoices.findIndex(function(x){return x.id===id;});
    if(idx>=0){DB.invoices[idx]=inv;}else{DB.invoices.push(inv);}
  }else{
    DB.invoices.push(inv);
  }
  closeModal('invoiceModal');
  saveItem('invoices',inv);
  refreshAll();
  renderAccounting();
  if(currentPage==='casting')renderCasting();
}

function deleteInvoice(id){
  if(!confirm('この請求書記録を削除しますか？'))return;
  DB.invoices=DB.invoices.filter(function(x){return x.id!==id;});
  deleteItem('invoices',id);
  refreshAll();
  renderAccounting();
  if(currentPage==='casting')renderCasting();
}

function invMonthOf(inv){return inv.payeeType==='ad'?(inv.adMonth||''):(inv.receivedDate||'').slice(0,7);}
function invSalesOf(inv){var s=DB.stores.find(function(x){return x.id===inv.storeId;});return s?(s.ourManager||''):'';}

var accShowSettled=false;
function toggleAccShowSettled(){
  accShowSettled=!accShowSettled;
  var btn=document.getElementById('accShowSettledBtn');
  if(btn){
    btn.textContent=accShowSettled?'未決済のみ表示':'すべて表示';
    btn.style.background=accShowSettled?'var(--accent-bg)':'';
    btn.style.color=accShowSettled?'var(--accent)':'';
    btn.style.borderColor=accShowSettled?'var(--accent-border)':'';
  }
  renderAccounting();
}

/* 経費の内訳（月別／店舗別）。月は請求書の受領日（広告費は対象月）、未登録は「受領日未登録」にまとめる */
var accExpMode='month';
var _accExpList=[];
function setAccExpMode(m){accExpMode=m;renderAccExpenseBreakdown(_accExpList);}
function renderAccExpenseBreakdown(list){
  _accExpList=list||[];
  var head=document.getElementById('accExpHead'),body=document.getElementById('accExpBody');
  if(!head||!body)return;
  var rows={};
  _accExpList.forEach(function(inv){
    if(inv.payeeType==='ad')return;
    var food=0,tr=0,oth=0;
    if(inv.payeeType==='creator'){tr=Number(inv.crTransport)||0;oth=Number(inv.other)||0;}
    else{tr=Number(inv.transport)||0;food=Number(inv.food)||0;}
    if(!food&&!tr&&!oth)return;
    var key=accExpMode==='month'?(invMonthOf(inv)||'受領日未登録'):(inv.storeId||'');
    var r=rows[key]||(rows[key]={food:0,tr:0,oth:0});
    r.food+=food;r.tr+=tr;r.oth+=oth;
  });
  var keys=Object.keys(rows).sort(function(a,b){
    if(accExpMode==='month'){
      if(a==='受領日未登録')return -1;if(b==='受領日未登録')return 1;
      return b.localeCompare(a);
    }
    return(rows[b].food+rows[b].tr+rows[b].oth)-(rows[a].food+rows[a].tr+rows[a].oth);
  });
  var on='background:var(--accent-bg);color:var(--accent);border-color:var(--accent-border)';
  var mb=document.getElementById('accExpModeMonth'),sb=document.getElementById('accExpModeStore');
  if(mb)mb.style.cssText=accExpMode==='month'?on:'';
  if(sb)sb.style.cssText=accExpMode==='store'?on:'';
  var th='padding:6px 10px;font-weight:400;color:var(--text2);text-align:right;border-bottom:1px solid var(--border)';
  head.innerHTML='<tr><th style="'+th.replace('text-align:right','text-align:left')+'">'+(accExpMode==='month'?'月':'店舗')+'</th><th style="'+th+'">飲食費</th><th style="'+th+'">交通費</th><th style="'+th+'">その他</th><th style="'+th+'">合計</th></tr>';
  if(!keys.length){body.innerHTML='<tr><td colspan="5" style="padding:10px;color:var(--text3)">経費はありません</td></tr>';return;}
  var td='padding:6px 10px;text-align:right;border-bottom:1px solid var(--border)';
  body.innerHTML=keys.map(function(k){
    var r=rows[k];
    var label=accExpMode==='month'?k:(k?storeName(k):'店舗未設定');
    return'<tr><td style="'+td.replace('text-align:right','text-align:left')+'">'+esc(label)+'</td>'
      +'<td style="'+td+'">'+fmtMoney(r.food)+'</td><td style="'+td+'">'+fmtMoney(r.tr)+'</td><td style="'+td+'">'+fmtMoney(r.oth)+'</td>'
      +'<td style="'+td+';font-weight:500">'+fmtMoney(r.food+r.tr+r.oth)+'</td></tr>';
  }).join('');
}

function renderAccounting(){
  if(!DB.invoices)DB.invoices=[];
  var getV=function(id){var el=document.getElementById(id);return el?el.value:'';};
  var filterStatus=getV('accFilterStatus');
  var filterMonth=getV('accFilterMonth');
  var filterStore=getV('accFilterStore');
  var filterSales=getV('accFilterSales');
  var filterType=getV('accFilterType');

  /* 店舗フィルタのオプション更新 */
  var storeSel=document.getElementById('accFilterStore');
  if(storeSel){
    storeSel.innerHTML='<option value="">全店舗</option>'+DB.stores.slice().sort(function(a,b){return(a.name||'').localeCompare(b.name||'');}).map(function(s){return'<option value="'+s.id+'"'+(s.id===filterStore?' selected':'')+'>'+esc(s.name)+'</option>';}).join('');
  }
  /* 担当営業フィルタのオプション更新（店舗の弊社担当から抽出） */
  var salesSel=document.getElementById('accFilterSales');
  if(salesSel){
    var salesNames=[...new Set(DB.stores.map(function(s){return s.ourManager;}).filter(Boolean))].sort();
    salesSel.innerHTML='<option value="">担当営業：全員</option>'+salesNames.map(function(n){return'<option value="'+esc(n)+'"'+(n===filterSales?' selected':'')+'>'+esc(n)+'</option>';}).join('');
  }
  /* 月フィルタのオプションを更新 */
  var monthSel=document.getElementById('accFilterMonth');
  if(monthSel){
    var months=[...new Set(DB.invoices.map(invMonthOf).filter(Boolean))].sort().reverse();
    var curMonth=monthSel.value;
    monthSel.innerHTML='<option value="">全期間</option>'+months.map(function(m){return'<option value="'+m+'"'+(m===curMonth?' selected':'')+'>'+m+'</option>';}).join('');
  }

  var baseFilter=function(inv){
    if(filterStatus&&inv.status!==filterStatus)return false;
    if(filterMonth&&invMonthOf(inv)!==filterMonth)return false;
    if(filterStore&&inv.storeId!==filterStore)return false;
    if(filterSales&&invSalesOf(inv)!==filterSales)return false;
    if(filterType&&(inv.payeeType||'influencer')!==filterType)return false;
    return true;
  };
  /* サマリーは「すべて表示」トグルの影響を受けず、選択中の条件全体の金額を表示する */
  var summaryList=DB.invoices.slice().filter(baseFilter);
  var list=summaryList.filter(function(inv){
    if(!accShowSettled&&invSettled(inv))return false;
    return true;
  }).sort(function(a,b){
    /* 受領日未登録を最上部に、それ以外は受領日が新しい順（古いものが下）に並べる */
    var ar=a.receivedDate||'',br=b.receivedDate||'';
    if(!ar&&br)return-1;
    if(ar&&!br)return 1;
    if(!ar&&!br)return 0;
    return br.localeCompare(ar);
  });

  /* サマリー集計（すべて表示トグル無視・税込ベース） */
  var totalAll=0,totalInf=0,totalCr=0,totalAd=0;
  summaryList.forEach(function(inv){var t=invInclTotal(inv);totalAll+=t;if(inv.payeeType==='creator')totalCr+=t;else if(inv.payeeType==='ad')totalAd+=t;else totalInf+=t;});
  var setVal=function(id,v){var el=document.getElementById(id);if(el)el.textContent=v;};
  /* 経費まとめ：飲食費（インフルエンサー）／交通費（インフルエンサー・クリエイター）／その他（クリエイター） */
  var expFood=0,expTransport=0,expOther=0;
  summaryList.forEach(function(inv){
    if(inv.payeeType==='ad')return;
    if(inv.payeeType==='creator'){expTransport+=Number(inv.crTransport)||0;expOther+=Number(inv.other)||0;}
    else{expTransport+=Number(inv.transport)||0;expFood+=Number(inv.food)||0;}
  });
  setVal('acc-exp-total','¥'+(expFood+expTransport+expOther).toLocaleString());
  setVal('acc-exp-food','¥'+expFood.toLocaleString());
  setVal('acc-exp-transport','¥'+expTransport.toLocaleString());
  setVal('acc-exp-other','¥'+expOther.toLocaleString());
  renderAccExpenseBreakdown(summaryList);
  setVal('acc-count',list.length);
  setVal('acc-total','¥'+totalAll.toLocaleString());
  setVal('acc-inf','¥'+totalInf.toLocaleString());
  setVal('acc-creator','¥'+totalCr.toLocaleString());
  setVal('acc-ad','¥'+totalAd.toLocaleString());

  var tb=document.getElementById('accBody');
  if(!tb)return;
  if(!list.length){
    tb.innerHTML='<tr><td colspan="9" class="empty-state">'+(accShowSettled?'費用記録がありません':'未決済の費用記録はありません（「すべて表示」で過去分も見られます）')+'</td></tr>';
    return;
  }
  tb.innerHTML=list.map(function(inv){
    var settled=invSettled(inv);
    var rowStyle=settled?'opacity:0.55;background:var(--bg3)':(inv.isEstimate?'border-left:3px solid var(--amber)':'');
    var type=inv.payeeType||'influencer';
    var isCreator=type==='creator',isAd=type==='ad';
    var payeeName=isAd?esc(inv.adPlatform||'広告')
      :isCreator?(function(){var c=(DB.creators||[]).find(function(x){return x.id===inv.creatorId;});return c?esc(c.crName):'—';})()
      :(function(){var i=DB.influencers.find(function(x){return x.id===inv.infId;});return i?esc(i.name):'—';})();
    var storeName2=inv.storeId?(function(){var s=DB.stores.find(function(x){return x.id===inv.storeId;});return s?esc(s.name):'—';})():'—';
    var incl=invInclTotal(inv),excl=invExclTotal(inv);
    var typeBadge=(isAd?'<span class="badge b-amber">📢 広告費</span>':isCreator?'<span class="badge b-pink">🎬 クリエイター</span>':'<span class="badge b-purple">👤 INF</span>')
      +(inv.isEstimate?' <span class="badge" style="background:var(--amber-bg);color:var(--amber);border-color:var(--amber-border)">🔖 仮</span>':'');
    var dateCell=isAd?(inv.adMonth?inv.adMonth+'<span style="color:var(--text3);font-size:11px"> 対象月</span>':'—'):(inv.receivedDate||'—');
    var breakdown=isAd?[['確定広告費',inv.adFee]]
      :isCreator?[['制作費',inv.makeFee],['交通費',inv.crTransport],['その他',inv.other]]
      :[['PR費',inv.prFee],['交通費',inv.transport],['飲食代',inv.food]];
    var breakdownHtml=breakdown.filter(function(b){return b[1];}).map(function(b){return'<span style="white-space:nowrap;color:var(--text3)">'+b[0]+' ¥'+Number(b[1]).toLocaleString()+'</span>';}).join('<span style="color:var(--text3)"> / </span>')||'<span style="color:var(--text3)">—</span>';
    return'<tr style="'+rowStyle+'">'
      +'<td class="td-mono" style="white-space:nowrap">'+dateCell+'</td>'
      +'<td>'+typeBadge+'</td>'
      +'<td style="font-weight:500">'+payeeName+(inv.billingName?'<div style="font-size:11px;color:var(--text3);font-weight:400">請求名義：'+esc(inv.billingName)+'</div>':'')+'</td>'
      +'<td style="color:var(--text2)">'+storeName2+'</td>'
      +'<td style="font-size:12px">'+breakdownHtml+'</td>'
      +'<td class="td-mono" style="text-align:right;white-space:nowrap"><div style="font-weight:500;color:var(--accent)">¥'+incl.toLocaleString()+'<span style="font-size:10px;color:var(--text3);font-weight:400"> 税込</span></div><div style="font-size:11px;color:var(--text3)">¥'+excl.toLocaleString()+' 税別</div></td>'
      +'<td onclick="event.stopPropagation()" style="min-width:220px">'
        +renderInvFlow(inv)
      +'</td>'
      +'<td style="color:var(--text2);max-width:120px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">'+esc(inv.note||'—')+'</td>'
      +'<td onclick="event.stopPropagation()" style="white-space:nowrap">'
        +'<button class="btn btn-sm" onclick="openInvoiceModal(\''+inv.id+'\')" style="margin-right:4px">編集</button>'
        +'<button class="btn-ghost-danger" onclick="deleteInvoice(\''+inv.id+'\')">削除</button>'
      +'</td>'
    +'</tr>';
  }).join('');
}

/* 課税対象（報酬・サービス対価）のみ消費税を計算。
   交通費・飲食代・その他は実費精算（立替経費）のため税対象外。 */
function invTaxableOf(inv){
  return inv.payeeType==='ad'?(inv.adFee||0)
    :inv.payeeType==='creator'?(inv.makeFee||0)
    :(inv.prFee||0);
}
function invExpenseOf(inv){
  return inv.payeeType==='ad'?0
    :inv.payeeType==='creator'?(inv.crTransport||0)+(inv.other||0)
    :(inv.transport||0)+(inv.food||0);
}
function invTaxRate(inv){return inv.taxRate!=null?inv.taxRate:10;}
function invExclTotal(inv){var tax=invTaxableOf(inv),r=invTaxRate(inv)/100;var taxExcl=inv.taxMode==='incl'?Math.round(tax/(1+r)):tax;return taxExcl+invExpenseOf(inv);}
function invInclTotal(inv){var tax=invTaxableOf(inv),r=invTaxRate(inv)/100;var taxIncl=inv.taxMode==='incl'?tax:Math.round(tax*(1+r));return taxIncl+invExpenseOf(inv);}

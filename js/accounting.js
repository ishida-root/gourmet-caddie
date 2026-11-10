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
  ['invPrFee','invTransport','invFood','invMakeFee','invCrTransport','invOther','invAdFee','invAdMonth','invBillingName','invNote','invModelName','invShootDate','invShootHours','invModelPayDate','invModelAddress'].forEach(function(fid){var el=document.getElementById(fid);if(el)el.value='';});
  var hrEl=document.getElementById('invHourlyRate');if(hrEl)hrEl.value=String(MODEL_HOURLY_RATE);
  var mnEl=document.getElementById('invModelMyNumber');if(mnEl)mnEl.checked=false;
  var mdl=document.getElementById('invModelNameList');
  if(mdl)mdl.innerHTML=modelNames().map(function(n){return'<option value="'+esc(n)+'"></option>';}).join('');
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
      if(pt==='model'){
        document.getElementById('invModelName').value=inv.modelName||'';
        document.getElementById('invShootDate').value=inv.shootDate||'';
        document.getElementById('invShootHours').value=inv.shootHours||'';
        document.getElementById('invHourlyRate').value=inv.hourlyRate||MODEL_HOURLY_RATE;
        document.getElementById('invModelPayDate').value=inv.payDate||'';
        document.getElementById('invModelAddress').value=inv.modelAddress||'';
        document.getElementById('invModelMyNumber').checked=!!inv.modelMynumberGiven;
      }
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
  var isInf=val==='influencer',isCreator=val==='creator',isAd=val==='ad',isModel=val==='model';
  var show=function(id,on){var el=document.getElementById(id);if(el)el.style.display=on?'':'none';};
  show('invModelField',isModel);
  show('invModelCosts',isModel);
  show('invModelAddressField',modelCanSeeAddress());
  show('invTaxModeGroup',!isModel);
  if(isModel){var inclR=document.querySelector('input[name="invTaxKindRadio"][value="incl"]');if(inclR)inclR.checked=true;}
  show('invInfField',isInf);
  show('invCreatorField',isCreator);
  show('invInfCosts',isInf);
  show('invCreatorCosts',isCreator);
  show('invAdCosts',isAd);
  show('invReceivedDateField',!isAd);
  show('invAdMonthField',isAd);
  show('invBillingNameField',!isAd&&!isModel);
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
  if(val==='model'){
    taxable=Math.round(g('invShootHours')*g('invHourlyRate'));expense=0;
    var mc=modelCalc(taxable),pd=document.getElementById('invModelPayDate').value||(document.getElementById('invShootDate').value?modelPayDateOf(document.getElementById('invShootDate').value):'');
    var calcEl=document.getElementById('invModelCalc');
    if(calcEl)calcEl.innerHTML='税込 ¥'+mc.incl.toLocaleString()+'　消費税 ¥'+mc.tax.toLocaleString()+'　税抜 ¥'+mc.excl.toLocaleString()
      +'<br>源泉所得税（税抜×10.21%） ¥'+mc.wh.toLocaleString()+'　<b>振込額 ¥'+mc.net.toLocaleString()+'</b>'
      +(pd?'<br>支払日 '+pd+'　源泉の納付期限 '+modelPayDeadline(pd):'');
  }
  else if(val==='creator'){taxable=g('invMakeFee');expense=g('invCrTransport')+g('invOther');}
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
  }else if(payeeType==='model'){
    var mName=(document.getElementById('invModelName').value||'').trim();
    if(!mName){alert('撮影モデルの氏名を入力してください');return;}
    var mShoot=document.getElementById('invShootDate').value;
    if(!mShoot){alert('撮影日（確定日）を入力してください');return;}
    var mHours=num('invShootHours'),mRate=num('invHourlyRate');
    inv={
      id:id,payeeType:'model',
      creatorId:'',infId:'',storeId:storeId,castingId:null,
      receivedDate:document.getElementById('invReceivedDate').value,
      status:document.getElementById('invStatus').value,
      modelName:mName,
      modelAddress:modelCanSeeAddress()?(document.getElementById('invModelAddress').value||'').trim():((DB.invoices.find(function(x){return x.id===id;})||{}).modelAddress||''),
      modelMynumberGiven:!!document.getElementById('invModelMyNumber').checked,
      shootDate:mShoot,shootHours:mHours,hourlyRate:mRate,
      payDate:document.getElementById('invModelPayDate').value||'',
      makeFee:Math.round(mHours*mRate),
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
  if(payeeType==='model'){inv.taxMode='incl';inv.taxRate=10;}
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

function invMonthOf(inv){return inv.payeeType==='ad'?(inv.adMonth||''):inv.payeeType==='model'?modelPayMonth(inv):(inv.receivedDate||'').slice(0,7);}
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
  var totalAll=0,totalInf=0,totalCr=0,totalAd=0,totalModel=0;
  summaryList.forEach(function(inv){var t=invInclTotal(inv);totalAll+=t;if(inv.payeeType==='creator')totalCr+=t;else if(inv.payeeType==='ad')totalAd+=t;else if(inv.payeeType==='model')totalModel+=t;else totalInf+=t;});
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
  renderAccModelLedger();
  setVal('acc-count',list.length);
  setVal('acc-total','¥'+totalAll.toLocaleString());
  setVal('acc-inf','¥'+totalInf.toLocaleString());
  setVal('acc-creator','¥'+totalCr.toLocaleString());
  setVal('acc-ad','¥'+totalAd.toLocaleString());
  setVal('acc-model','¥'+totalModel.toLocaleString());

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
    var isCreator=type==='creator',isAd=type==='ad',isModel=type==='model';
    var payeeName=isAd?esc(inv.adPlatform||'広告')
      :isModel?esc(inv.modelName||'—')
      :isCreator?(function(){var c=(DB.creators||[]).find(function(x){return x.id===inv.creatorId;});return c?esc(c.crName):'—';})()
      :(function(){var i=DB.influencers.find(function(x){return x.id===inv.infId;});return i?esc(i.name):'—';})();
    var storeName2=inv.storeId?(function(){var s=DB.stores.find(function(x){return x.id===inv.storeId;});return s?esc(s.name):'—';})():'—';
    var incl=invInclTotal(inv),excl=invExclTotal(inv);
    var typeBadge=(isAd?'<span class="badge b-amber">📢 広告費</span>':isModel?'<span class="badge b-green">📸 撮影モデル</span>':isCreator?'<span class="badge b-pink">🎬 クリエイター</span>':'<span class="badge b-purple">👤 INF</span>')
      +(inv.isEstimate?' <span class="badge" style="background:var(--amber-bg);color:var(--amber);border-color:var(--amber-border)">🔖 仮</span>':'');
    var dateCell=isAd?(inv.adMonth?inv.adMonth+'<span style="color:var(--text3);font-size:11px"> 対象月</span>':'—'):(inv.receivedDate||'—');
    var mcl=isModel?modelCalc(invInclTotal(inv)):null;
    var breakdown=isAd?[['確定広告費',inv.adFee]]
      :isModel?[['報酬（税込）',inv.makeFee],['源泉',mcl.wh],['振込額',mcl.net]]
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
    :(inv.payeeType==='creator'||inv.payeeType==='model')?(inv.makeFee||0)
    :(inv.prFee||0);
}
function invExpenseOf(inv){
  return (inv.payeeType==='ad'||inv.payeeType==='model')?0
    :inv.payeeType==='creator'?(inv.crTransport||0)+(inv.other||0)
    :(inv.transport||0)+(inv.food||0);
}
function invTaxRate(inv){return inv.taxRate!=null?inv.taxRate:10;}
function invExclTotal(inv){if(inv.payeeType==='model')return modelCalc(inv.makeFee).excl;var tax=invTaxableOf(inv),r=invTaxRate(inv)/100;var taxExcl=inv.taxMode==='incl'?Math.round(tax/(1+r)):tax;return taxExcl+invExpenseOf(inv);}
function invInclTotal(inv){var tax=invTaxableOf(inv),r=invTaxRate(inv)/100;var taxIncl=inv.taxMode==='incl'?tax:Math.round(tax*(1+r));return taxIncl+invExpenseOf(inv);}


/* ========== 撮影モデル（源泉徴収・支払調書の管理） ==========
   税理士さんの回答（2026-10-26）に基づく。時給は税込。
   消費税＝税込×10/110の切り捨て、税抜＝税込−消費税、源泉＝税抜×10.21%の切り捨て、振込＝税込−源泉。
   確定日＝撮影日。支払日は撮影日の翌月末（変更可）。源泉の納付期限は、支払った月の翌月10日。
   税理士さんへ：毎月＝翌月3日ごろまでに「月の集計」、毎年＝1月の初めに「年の集計」。
   マイナンバーの番号は保存しない（渡したかどうかだけ記録）。 */
var MODEL_HOURLY_RATE=1300;
/* 撮影モデルの住所は石田さんだけが見られる・入力できる（2026-11-10 決定）。ほかの人が編集しても、保存済みの住所は消えない */
function modelCanSeeAddress(){return typeof canEditCasting==='function'&&canEditCasting();}
var MODEL_REPORT_LIMIT=50000; /* 支払調書の対象：年の支払額が5万円を超えた人（税込で判定。2026-10-26 石田） */

function modelCalc(incl){
  incl=Math.round(Number(incl)||0);
  var tax=Math.floor(incl*10/110);
  var excl=incl-tax;
  var wh=Math.floor(excl*1021/10000);
  return{incl:incl,tax:tax,excl:excl,wh:wh,net:incl-wh};
}
function _mp2(n){return(n<10?'0':'')+n;}
/* 撮影日（yyyy-mm-dd）の翌月末 */
function modelPayDateOf(shootDate){
  var p=String(shootDate||'').split('-');
  if(p.length<3)return'';
  var d=new Date(Number(p[0]),Number(p[1])+1,0);
  return d.getFullYear()+'-'+_mp2(d.getMonth()+1)+'-'+_mp2(d.getDate());
}
/* 支払日の翌月10日（源泉の納付期限） */
function modelPayDeadline(payDate){
  var p=String(payDate||'').split('-');
  if(p.length<3)return'';
  var d=new Date(Number(p[0]),Number(p[1]),10);
  return d.getFullYear()+'-'+_mp2(d.getMonth()+1)+'-10';
}
function modelPayDate(inv){return inv.payDate||modelPayDateOf(inv.shootDate);}
function modelPayMonth(inv){return(modelPayDate(inv)||'').slice(0,7);}
function modelNames(){
  var seen={};
  (DB.invoices||[]).forEach(function(v){if(v.payeeType==='model'&&v.modelName)seen[v.modelName]=1;});
  return Object.keys(seen).sort();
}
/* 同じ氏名の過去の記録から、住所・マイナンバー受領を引き継ぐ */
function fillModelFromName(){
  var name=(document.getElementById('invModelName').value||'').trim();
  if(!name)return;
  var past=(DB.invoices||[]).filter(function(v){return v.payeeType==='model'&&v.modelName===name;})
    .sort(function(a,b){return(b.shootDate||'').localeCompare(a.shootDate||'');});
  var addrEl=document.getElementById('invModelAddress');
  if(addrEl&&!addrEl.value){var h=past.find(function(v){return v.modelAddress;});if(h)addrEl.value=h.modelAddress;}
  var mn=document.getElementById('invModelMyNumber');
  if(mn&&!mn.checked&&past.some(function(v){return v.modelMynumberGiven;}))mn.checked=true;
}

var accModelMode='month';
var _accModelRows=[];
function setAccModelMode(m){accModelMode=m;var sel=document.getElementById('accModelPeriod');if(sel)sel.value='';renderAccModelLedger();}
function renderAccModelLedger(){
  var head=document.getElementById('accModelHead'),body=document.getElementById('accModelBody'),sel=document.getElementById('accModelPeriod'),sum=document.getElementById('accModelSummary');
  if(!head||!body||!sel)return;
  var all=(DB.invoices||[]).filter(function(v){return v.payeeType==='model';});
  var list=all.filter(function(v){return!v.isEstimate;});
  var estCount=all.length-list.length;
  var on='background:var(--accent-bg);color:var(--accent);border-color:var(--accent-border)';
  var mb=document.getElementById('accModelModeMonth'),yb=document.getElementById('accModelModeYear');
  if(mb)mb.style.cssText=accModelMode==='month'?on:'';
  if(yb)yb.style.cssText=accModelMode==='year'?on:'';
  var keyOf=function(v){return accModelMode==='month'?modelPayMonth(v):(v.shootDate||'').slice(0,4);};
  var periods=[];list.forEach(function(v){var k=keyOf(v);if(k&&periods.indexOf(k)<0)periods.push(k);});
  periods.sort().reverse();
  var cur=sel.value;
  if(periods.indexOf(cur)<0)cur=periods[0]||'';
  sel.innerHTML=periods.length?periods.map(function(p){return'<option value="'+p+'"'+(p===cur?' selected':'')+'>'+p+(accModelMode==='month'?'（支払月）':'年（撮影日の年）')+'</option>';}).join(''):'<option value="">データなし</option>';
  var th='padding:6px 8px;font-weight:400;color:var(--text2);text-align:right;border-bottom:1px solid var(--border);white-space:nowrap';
  var thl=th.replace('text-align:right','text-align:left');
  var td='padding:6px 8px;text-align:right;border-bottom:1px solid var(--border);white-space:nowrap';
  var tdl=td.replace('text-align:right','text-align:left');
  var rows=list.filter(function(v){return keyOf(v)===cur;});
  _accModelRows=[];
  var note=estCount?'<div style="color:var(--text3)">※仮の費用（'+estCount+'件）は、請求書が届くまで集計に入れていません</div>':'';
  if(!cur||!rows.length){
    head.innerHTML='';body.innerHTML='<tr><td style="padding:10px;color:var(--text3)">撮影モデルの記録はありません（「＋ 費用追加」→「📸 撮影モデル」で登録します）</td></tr>';
    if(sum)sum.innerHTML=note;
    return;
  }
  if(accModelMode==='month'){
    rows.sort(function(a,b){return(a.shootDate||'').localeCompare(b.shootDate||'');});
    var tot={incl:0,tax:0,excl:0,wh:0,net:0},names={};
    head.innerHTML='<tr><th style="'+thl+'">確定日（撮影日）</th><th style="'+thl+'">支払日</th><th style="'+thl+'">氏名</th><th style="'+th+'">税込</th><th style="'+th+'">税抜</th><th style="'+th+'">消費税</th><th style="'+th+'">源泉</th><th style="'+th+'">振込額</th></tr>';
    _accModelRows.push(['確定日（撮影日）','支払日','氏名','税込','税抜','消費税','源泉所得税','振込額']);
    body.innerHTML=rows.map(function(v){
      var c=modelCalc(invInclTotal(v));names[v.modelName]=1;
      ['incl','tax','excl','wh','net'].forEach(function(k){tot[k]+=c[k];});
      _accModelRows.push([v.shootDate||'',modelPayDate(v),v.modelName||'',c.incl,c.excl,c.tax,c.wh,c.net]);
      return'<tr><td style="'+tdl+'">'+esc(v.shootDate||'')+'</td><td style="'+tdl+'">'+esc(modelPayDate(v))+'</td><td style="'+tdl+'">'+esc(v.modelName||'')+'</td>'
        +'<td style="'+td+'">'+fmtMoney(c.incl)+'</td><td style="'+td+'">'+fmtMoney(c.excl)+'</td><td style="'+td+'">'+fmtMoney(c.tax)+'</td><td style="'+td+'">'+fmtMoney(c.wh)+'</td><td style="'+td+'">'+fmtMoney(c.net)+'</td></tr>';
    }).join('');
    var n=Object.keys(names).length;
    _accModelRows.push(['合計','',n+'人',tot.incl,tot.excl,tot.tax,tot.wh,tot.net]);
    if(sum)sum.innerHTML='<b>'+esc(cur)+' 支払分：'+n+'人</b>　税込 '+fmtMoney(tot.incl)+'／税抜 '+fmtMoney(tot.excl)+'／源泉所得税 <b>'+fmtMoney(tot.wh)+'</b>／振込額 '+fmtMoney(tot.net)
      +'<br>税理士さんへ：翌月3日ごろまでにこの表を渡す（ペイジー番号の発行を依頼）。源泉所得税の納付期限は '+esc(modelPayDeadline(cur+'-01'))+'（ペイジー納付）。'+note;
  }else{
    var by={};
    rows.forEach(function(v){
      var c=modelCalc(invInclTotal(v));
      var p=by[v.modelName]||(by[v.modelName]={name:v.modelName,incl:0,excl:0,wh:0,count:0,addr:'',my:false,addrDate:''});
      p.incl+=c.incl;p.excl+=c.excl;p.wh+=c.wh;p.count++;
      if(v.modelAddress&&(v.shootDate||'')>=p.addrDate){p.addr=v.modelAddress;p.addrDate=v.shootDate||'';}
      if(v.modelMynumberGiven)p.my=true;
    });
    var people=Object.keys(by).map(function(k){return by[k];}).sort(function(a,b){return b.incl-a.incl;});
    var over=people.filter(function(p){return p.incl>MODEL_REPORT_LIMIT;});
    head.innerHTML='<tr><th style="'+thl+'">氏名</th><th style="'+th+'">回数</th><th style="'+th+'">税込の合計</th><th style="'+th+'">税抜の合計</th><th style="'+th+'">源泉の合計</th><th style="'+thl+'">支払調書</th><th style="'+thl+'">'+(modelCanSeeAddress()?'住所':'')+'</th><th style="'+thl+'">マイナンバー</th></tr>';
    _accModelRows.push(['氏名','回数','税込の合計','税抜の合計','源泉所得税の合計','支払調書（5万円超）','住所','マイナンバー（渡したか）']);
    body.innerHTML=people.map(function(p){
      var isOver=p.incl>MODEL_REPORT_LIMIT;
      var warnAddr=isOver&&!p.addr,warnMy=isOver&&!p.my;
      _accModelRows.push([p.name,p.count,p.incl,p.excl,p.wh,isOver?'対象':'対象外',modelCanSeeAddress()?p.addr:'',isOver?(p.my?'渡した':'未'):'']);
      return'<tr><td style="'+tdl+'">'+esc(p.name)+'</td><td style="'+td+'">'+p.count+'</td><td style="'+td+'">'+fmtMoney(p.incl)+'</td><td style="'+td+'">'+fmtMoney(p.excl)+'</td><td style="'+td+'">'+fmtMoney(p.wh)+'</td>'
        +'<td style="'+tdl+'">'+(isOver?'<span style="color:var(--red);font-weight:500">対象（5万円超）</span>':'対象外')+'</td>'
        +'<td style="'+tdl+(warnAddr&&modelCanSeeAddress()?';color:var(--red)':'')+'">'+(!modelCanSeeAddress()?'':(p.addr?esc(p.addr):(warnAddr?'⚠ 未入力':'—')))+'</td>'
        +'<td style="'+tdl+(warnMy?';color:var(--red)':'')+'">'+(isOver?(p.my?'渡した':'⚠ 未'):'—')+'</td></tr>';
    }).join('');
    if(sum)sum.innerHTML='<b>'+esc(cur)+'年（撮影日の年）：'+people.length+'人</b>　うち支払調書の対象（税込の合計が5万円を超えた人）<b>'+over.length+'人</b>'
      +'<br>税理士さんへ：1月の初めにこの表を渡す（支払調書は1月末までに税理士さんが提出）。対象の人は住所とマイナンバーが必要。マイナンバーの番号は、このツールには書かず、税理士さんに直接渡す。5万円以下の人も記録は残す。'+note;
  }
}
function downloadAccModelCsv(){
  if(!_accModelRows.length){alert('出力するデータがありません');return;}
  var sel=document.getElementById('accModelPeriod');
  var csv='﻿'+_accModelRows.map(function(r){return r.map(function(c){var s=String(c==null?'':c);return/[",\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;}).join(',');}).join('\r\n');
  var blob=new Blob([csv],{type:'text/csv;charset=utf-8'});
  var a=document.createElement('a');
  a.href=URL.createObjectURL(blob);
  a.download='撮影モデル_'+(accModelMode==='month'?'月の集計_':'年の集計_')+(sel?sel.value:'')+'.csv';
  document.body.appendChild(a);a.click();document.body.removeChild(a);
  setTimeout(function(){URL.revokeObjectURL(a.href);},1000);
}

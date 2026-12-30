import BasicDialog from './components/basic-dialog.js';
import ButtonCssIcon from './components/button-css-icon.js';
import GoogleIcon from './components/google-icon.js';
import ToggleButton from './components/toggle-button.js'
import TreeItem from './components/tree-item.js';

import {PackageModel, FontPackageModel, FolderModel} from './components/class.js'

const {createApp, ref, computed, watch, onMounted, toRaw} = Vue;

const rootApp = createApp({
  components: {
    BasicDialog,
    ButtonCssIcon,
    GoogleIcon,
    ToggleButton,
    TreeItem,
  },
  
  setup () {
    let defPackageDic = {};
    let fontEquivDic = {};

    const setting = ref({
      process: "home",
      type: "Effect",
      previewFont: {
        enabled: true,
        fontSize: 1,
        defFontFamily: ""
      },
      labelSort: {
        isAsc: true,
        style: "folderIsBottom"
      },
      delDupSort: {
        isAsc: true,
        style: "initOrder"
      },
      setToHide: true
    });

    const delDupSortType = ref([
      {label:'X', value:'toDelete', isAsc:true},
      {label:'並び順', value:'order', isAsc:true},
      {label:'(読込時)', value:'initOrder', isAsc:true},
      {label:'パッケージ名', value:'name', isAsc:true},
    ]);

    /** 現在インストールされているパッケージが既に読み込まれているか否か
     * @type {boolean}
     */
    let installedPackageIsLoaded = false;
    /** 現在インストールされているパッケージのセットの集合体
     * @type {Map.<string, Set.string>}
     */
    const installedPackage = new Map([
      [ 'Effect', new Set() ], // anm2, cam2, scn2, obj2, .object(alias)
      [ 'Movement', new Set() ], // tra2
      [ 'Params', new Set() ], // params
    ]);

    /** 対象外の設定項目を保存する配列
     * @type {string[]}
     */
    const systemArr = [];
    /** 読み込まれているフォントのフォントファミリーの集合
     * @type {Set.string}
     */
    const fontFamilySet = ref(new Set());

    /** ツリー形式のパッケージデータの集合
     * @type {Map.<string, (FolderModel|PackageModel)[]>}
     */
    const treeDataMap = ref(new Map([
      [ 'Color',    [] ],
      [ 'Effect',   [] ],
      [ 'Font',     [] ],
      [ 'Movement', [] ],
      [ 'Params',   [] ],
    ]));
    /** 読み込み時のtreeDataMap
     * @type {Map.<string, (FolderModel|PackageModel)[]>}
     */
    const initTreeDataMap = new Map([
      [ 'Color',    [] ],
      [ 'Effect',   [] ],
      [ 'Font',     [] ],
      [ 'Movement', [] ],
      [ 'Params',   [] ],
    ]);

    const dataMapKeys = ref(new Set([
      'Color',
      'Effect',
      'Font',
      'Movement',
      'Params',
    ]));
    /** 表示されているツリー形式のパッケージデータ
     * @type {(FolderModel|PackageModel)[]}
     */
    const shownTreeData = computed(()=>treeDataMap.value.get(setting.value.type));
    
    /** treeDataMapをflatにしたもの
     * @type {Map.<string, PackageModel[]>}
     */
    const flatDataMap = computed(() => {
      const resultMap = new Map();
      treeDataMap.value.forEach((modelDatas, key) => {
        orderTreeDatas(modelDatas);
        const resultArr = tree2flat(modelDatas);
        resultMap.set(key, resultArr);
      });
      console.log('compute flat-data-map.');
      console.log('treeDataMap : ', treeDataMap.value);
      console.log('--> flatDataMap : ', resultMap);
      return resultMap;

      /**
       * 
       * @param {(PackageModel|FolderModel)[]} modelDatas 
       * @param {string[]} parents 
       * @returns {(PackageModel|FolderModel)[]}
       */
      function tree2flat (modelDatas, parents=[]) {
        const resultArr = [];
        modelDatas.forEach(modelData => {
          // package model
          if (!modelData.children) {
            modelData.parents = [...parents];
            resultArr.push(modelData);

          // folder model
          } else {
            const arr = tree2flat(modelData.children, [...parents, modelData.name]);
            resultArr.push(...arr);
          }
        });
        return resultArr;
      }
    });

    /** flatDataMapをソートしたもの、「設定を削除」ページ用
     * @type {Map.<string, PackageModel[]>}
     */
    const delDupData = computed(() => {
      const sortStyle = setting.value.delDupSort.style;
      const isAsc = setting.value.delDupSort.isAsc ? 1 : -1;
      const target = flatDataMap.value.get(setting.value.type);
      if (sortStyle==='order')
        return target.toSorted((a,b) => isAsc * (a.order - b.order));
      else 
        return target.toSorted((a,b) => isAsc * (a[sortStyle] > b[sortStyle] ? 1 : -1));
    });


    
    async function readIniFile(e) {
      const file = e.currentTarget.files[0];
      if (!file) return;
      e.currentTarget.value = null;
      console.log('read aviutl2.ini.');
      const string = await file.text();
      createTreeDataFromString(string);
      if (setting.value.process==='home') setting.value.process = 'labeling';
    }
    function createTreeDataFromString (string) {
      // initialize
      initTreeDataMap.forEach(arr=>arr.splice(0));
      treeDataMap.value.forEach(arr=>arr.splice(0));
      systemArr.splice(0);
      fontFamilySet.value.clear();

      // read file
      /** 読み込み時のflatなパッケージデータ
       * @type {Map<string, PackageModel[]}
       */
      const initFlatData = new Map([
        [ 'Color',    [] ],
        [ 'Effect',   [] ],
        [ 'Font',     [] ],
        [ 'Movement', [] ],
        [ 'Params',   [] ],
      ]);

      string
        .split(/^\[/mg)
        .filter(Boolean)
        .forEach(el => {
          if (/^(?:Color|Effect|Font|Movement|Params)\..+\](?:\r\n|\n|$)/.test(el)) {
            const splitArr = el.trim().split('\r\n');
            const {type, name} = splitArr.shift().match(/(?<type>.+?)\.(?<name>.+?)\]$/)?.groups ?? {};
            if (!type) return;

            const model = type==='Font' ? new FontPackageModel({name:name}) : new PackageModel({name:name});
            
            if (
               installedPackageIsLoaded &&
               installedPackage.has(type) &&
              !installedPackage.get(type).has(name)
            ) {
              model.toDelete = true;
              model.uninstalled = true;
            }

            // 各種設定項目を読込
            splitArr.forEach(row => {
              let {key, value} = row.match(/(?<key>.+?)=(?<value>.*)/)?.groups ?? {};
              if (!key) return;
              switch (key) {
                case 'label':
                  let arr = value.split(',').filter(Boolean);
                  const firstLabel = arr.shift() ?? '';
                  model.parents = firstLabel.split('\\').filter(Boolean);
                  model.tags = arr;
                  break;
                case 'hide':
                case 'order':
                  model[key] = parseInt(value);
                  break;
                default:
                  model.exProps[key] = value;
              }
            });
            model.initOrder = model.order;
            initFlatData.get(type).push(model);
          }
          else {
            systemArr.push('[' + el.trim());
          }
        });
      
      initFlatData.forEach(arr => arr.sort((a,b) => a.order - b.order));

      
      // update fontfamily set and add font style
      const fontFamilyArr = [];
      initFlatData.get('Font').forEach(model => {
        let fontFamily = model.name;
        const fontDic = {fontFamily: null, fontWeight: null, fontStretch: null};

        // weight
        const weightKey = [...Object.keys(fontEquivDic.fontWeight)].find(key => new RegExp(` ${key}\\b`,'i').test(fontFamily));
        if (weightKey) {
          fontDic.fontWeight = fontEquivDic.fontWeight[weightKey];
          fontFamily = fontFamily.replace(new RegExp(` ${weightKey}\\b`,'i'),'');
        }
        // condensed
        const stretchKey = [...Object.keys(fontEquivDic.fontStretch)].find(key => new RegExp(` ${key}\\b`,'i').test(fontFamily));
        if (stretchKey) {
          fontDic.fontStretch = fontEquivDic.fontStretch[stretchKey];
          fontFamily = fontFamily.replace(new RegExp(` ${stretchKey}\\b`,'i'),'');
        }
        // font-family
        fontDic.fontFamily = fontFamily;
        fontFamilyArr.push(fontFamily);
        model.fontStyle = fontDic;
      });
      fontFamilySet.value = new Set(fontFamilyArr.sort());


      // transform to tree data
      initFlatData.forEach((modelArr, key) => {
        const resultArr = [];
        modelArr.forEach(packageModel => {
          let addTarget = resultArr;
          packageModel.parents.forEach(parent => {
            const existFolder = addTarget.find(model=>model.name===parent && model instanceof FolderModel);
            if (existFolder) {
              addTarget = existFolder.children;
            } else {
              const newFolder = new FolderModel({name:parent});
              addTarget.push(newFolder);
              addTarget = newFolder.children;
            }
          });
          addTarget.push(packageModel);
        });
        orderTreeDatas(resultArr);
        treeDataMap.value.set(key, resultArr);
        initTreeDataMap.set(key, resultArr.map(model=>model.clone()));
      });
      console.log('init-tree-data-map : ', initTreeDataMap);
    }

    async function readInstalledPackage(e) {
      const files = e.currentTarget.files;
      if (!files) return;

      // initialize
      installedPackageIsLoaded = true;
      installedPackage.values().forEach(set=>set.clear());

      // add default package
      Object.keys(defPackageDic).forEach(key=>
        installedPackage.set(key, new Set(defPackageDic[key]))
      );

      // add packages to installedPackage
      await Promise.all(Array.from(files, async file => {
        const {filename, extension} = file.name.match(/(?<filename>.+)\.(?<extension>.+?)$/)?.groups ?? {};

        if (!/^(?:anm2?|cam2?|scn2?|obj2?|tra2?|object|effect|params)$/.test(extension)) return;

        // param
        if (extension==='params') {
          const text = await file.text();
          text.split('\r\n').filter(Boolean).forEach(row => {
            if (row.charAt(0)===';') return;
            const paramname = row.match(/^(.+)=[\d\-., ]*$/)?.[1];
            installedPackage.get('Params').add(`${paramname}@${filename}`);
          });
        }
        // alias
        else if (extension==='object' || extension==='effect') {
          installedPackage.get('Effect').add(`${extension}.${filename}`);
        }
        // anm2?|cam2?|scn2?|obj2?|tra2?
        else {
          const addTargetSet = installedPackage.get(extension.startsWith('tra') ? 'Movement' : 'Effect');
          // デフォルトのスクリプトファイル
          if (filename==='script') {
            let text;
            if (extension.endsWith('2')) text = await file.text();
            else text = new TextDecoder('shift_jis').decode(await file.arrayBuffer());
            text.match(/(?<=^@).+$/mg).forEach(packagename => addTargetSet.add(packagename));
          } 
          // 複数スクリプトファイル
          else if (filename.charAt(0)==='@') {
            let text;
            if (extension.endsWith('2')) text = await file.text();
            else text = new TextDecoder('shift_jis').decode(await file.arrayBuffer());
            text.match(/(?<=^@).+$/mg).forEach(packagename => addTargetSet.add(packagename+filename));
          } 
          // 単一スクリプトファイル
          else {
            addTargetSet.add(filename);
          }
        }
      }));

      // reflect to packageData
      installedPackage.forEach((set, key) => {
        flatDataMap.value.get(key).forEach(pacakgeModel => {
          if (set.has(pacakgeModel.name)) return;
          pacakgeModel.uninstalled = true;
          pacakgeModel.toDelete = true;
        });
      });
    }

    function resetPackageData() {
      treeDataMap.value.keys().forEach(key => 
        treeDataMap.value.set(key, initTreeDataMap.get(key).map(model=>model.clone()))
      );
    }

    function clear() {
      initTreeDataMap.forEach(arr => arr.splice(0));
      treeDataMap.value.forEach(arr=>arr.splice(0));
      systemArr.splice(0);
      fontFamilySet.value.clear();
      setting.value.previewFont.defFontFamily = '';
    }

    function saveIniFile() {
      const resultArr = [...systemArr];
      flatDataMap.value.forEach((packageArr,key) => {
        packageArr
          .filter(pacakgeModel=>!pacakgeModel.toDelete)
          .sort((a,b) => a.order - b.order)
          .forEach(packageModel=> {
            resultArr.push(`[${key}.${packageModel.name}]`);
            const label = [
              packageModel.parents.filter(Boolean).join('\\'),
              ...packageModel.tags
            ]
              .filter(Boolean)
              .join(',');
            resultArr.push(`label=${label}`);
            resultArr.push(`hide=${packageModel.hide}`);
            resultArr.push(`order=${packageModel.order}`);
            Object.entries(packageModel.exProps).forEach(([key,value]) => resultArr.push(`${key}=${value}`));
          });
      });

      // save
      const blob = new Blob([resultArr.join('\r\n')], {type:'text/plain'});
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = 'aviutl2.ini';
      link.click();
    }

    function dropInifile (e) {
      if (!e.dataTransfer.files[0].name.endsWith('.ini')) return;
      document.getElementById('iniInput').files = e.dataTransfer.files;
      document.getElementById('iniInput').dispatchEvent(new Event('change'));
    }


    /** @type { {parent: (FolderModel|PackageModel)[], index: number}[] } */
    const insertTarget = ref([]);
    /** @type { {model: Model, parent: (FolderModel|PackageModel)[], index: number}[] } */
    const insertItems = ref([]);
    const dragData = ref({isDragging: false, startModel: null});
    const resultDivClass = computed(() => {
      const targetDownFlag = 
        dragData.value.startModel === null &&
        insertTarget.value.at(-1)?.parent === shownTreeData.value && 
        insertTarget.value.at(-1)?.index === shownTreeData.value.length;
      return {'is-target-down': targetDownFlag, };
    });

    function clearInsertChoice () {
      insertTarget.value.splice(0);
      insertItems.value.splice(0);
    }
    watch(()=>[setting.value.process, setting.value.type], clearInsertChoice);

    function clickNextInput(e) {e.currentTarget.nextElementSibling?.click();}

    function bulkSetHide (model, newState, includeDecendant=false) {
      // パッケージの場合
      if (!model.children) model.hide = newState ? 1 : 0;
      // フォルダの場合
      else if (includeDecendant) model.children.forEach(child=>bulkSetHide(child, newState));
    }

    /**
     * Modelデータのorderを更新する関数
     * @param {(PackageModel|FolderModel)[]} modelDatas 
     * @param {number} startOrder 
     * @returns 
     */
    function orderTreeDatas (modelDatas, startOrder=0) {
      if (startOrder===0) console.log('order tree datas', modelDatas[0]?.name);
      let order = startOrder-1;
      modelDatas.forEach(modelData => {
        // package model
        if (!modelData.children) {
          order = Math.floor(order) + 1;
          modelData.order = order;

        // folder model
        } else {
          order += 0.01;
          modelData.order = order;
          order = orderTreeDatas(modelData.children, order+1);
        }
      });
      return order;
    }

    /** 選択フォルダ内の要素をInsertItemsから除く
     * これをしないと要素がフォルダ外に出てしまう
     */
    function deleteChildTreeItem (modelArr) {
      modelArr
        .filter(model => model.children)
        .forEach(model => {
          // modelの子modelがinsertModelsにあったら削除
          model.children.forEach(child => {
            const i = insertItems.value.findIndex(item=>item.model===child);
            if (i>-1) insertItems.value.splice(i,1);
            if (child.children) deleteChildTreeItem(child.children);
          });
        });
    }



    // -----------------------
    //      drag and click
    // -----------------------
    function mouseDownNewFolder () {
      insertItems.value.push({model:new FolderModel(), parent:null, index:null});
    }
    function mouseEnterToDropArea (e) {
      if (!dragData.value.isDragging) return;
      e.currentTarget.classList.add('is-target');
    }
    function mouseLeaveFromDropArea (e) {
      if (!dragData.value.isDragging) return;
      e.currentTarget.classList.remove('is-target');
    }
    function mouseEnterToResultDiv (e) {
      if (!dragData.value.isDragging) return;
      const bodyHeight = e.currentTarget.getBoundingClientRect().height;
      const index = e.offsetY > bodyHeight/2 ? shownTreeData.value.length : 0;
      insertTarget.value.push({parent: shownTreeData.value, index: index});
    }
    function mouseLeaveFromResultDiv (e) {
      if (!dragData.value.isDragging) return;
      insertTarget.value.pop();
    }

    function mouseDownAll (e) {
      dragData.value.isDragging = true;
    }
    function mouseUpAll (e) {
      dragData.value.isDragging = false;
      dragData.value.startModel = null;
      if (!e.ctrlKey) clearInsertChoice();
    }
    
    function mouseUpDropArea (e, toAll, toTop) {
      e.currentTarget.classList.remove('is-target');

      // フォルダに含まれている子要素をinsertItemsから削除
      deleteChildTreeItem(insertItems.value.map(item=>item.model));

      // 挿入アイテムのソート ... 選択順で追加されてしまうため
      insertItems.value
        .sort((a, b) => a.model.order - b.model.order);

      if (toAll) { // 全体の先頭/末尾へ
        // 大元アイテムの削除
        insertItems.value.forEach(item=>{
          if (!item.parent) return;
          const i = item.parent.findIndex(model=>model===item.model);
          item.parent.splice(i, 1);
        });
        // 挿入
        const index = toTop ? 0 : shownTreeData.value.length;
        shownTreeData.value.splice(index, 0, ...insertItems.value.map(item=>item.model));

      } else { // グループの先頭/末尾へ
        insertItems.value
          .forEach(item => {
            // 大元アイテムの削除
            if (item.parent) {
              const i = item.parent.findIndex(model=>model===item.model);
              item.parent.splice(i, 1);
            }
            // 挿入
            const index = toTop ? 0 : item.parent.length;
            item.parent.splice(index, 0, item.model);
          });
      }
      orderTreeDatas(shownTreeData.value);
    }

    function mouseDownResultDiv () {
      insertTarget.value.unshift({parent: shownTreeData.value, index: 0});
    }
    // drop, drag-end相当
    function mouseUpResultDiv () {
      if (dragData.value.startModel) {
        console.log('this is CLICK, not DROP');
        return;
      }
      if (!insertTarget.value.length) {
        console.log('drop target is NOT exist.');
        return;
      }
      console.log('drop for :', toRaw(insertTarget.value.at(-1)));

      // フォルダに含まれている子要素をinsertItemsから削除
      deleteChildTreeItem(insertItems.value.map(item=>item.model));

      const target = insertTarget.value.at(-1);
      const a = insertItems.value.filter(item=> item.parent === target.parent && item.index < target.index);

      // folderをfolder内部にドロップすると消える対策
      const isContainingTarget = insertItems.value
        .filter(item => item.model.children)
        .some(item => item.model.has(target.parent[target.index]));
      if (isContainingTarget) {
        console.log('target is contained in selected folder.');
        return;
      }
      
      // 挿入アイテムのソート ... 選択順で追加されてしまうため
      insertItems.value
        .sort((a, b) => a.model.order - b.model.order);

      // 大元アイテムの削除
      insertItems.value.forEach(item=>{
        if (!item.parent) return;
        const i = item.parent.findIndex(model=>model===item.model);
        item.parent.splice(i, 1);
      });
      
      // 挿入
      target.parent.splice(target.index-a.length, 0, ...insertItems.value.map(item=>item.model));

      orderTreeDatas(shownTreeData.value);
    }



    onMounted(async () => {
      setting.value = await fetch('./data/setting.json').then(res=>res.json());
      defPackageDic = await fetch('./data/default-packages.json').then(res=>res.json());
      fontEquivDic  = await fetch('./data/font-style.json').then(res=>res.json());
    });



    return {
      delDupSortType,

      setting,
      dataMapKeys,
      shownTreeData,

      fontFamilySet,

      delDupData,

      readIniFile,
      readInstalledPackage,
      resetPackageData,
      clear,
      saveIniFile,
      dropInifile,
      
      insertTarget,
      insertItems,
      dragData,
      resultDivClass,
      clickNextInput,
      bulkSetHide,

      mouseEnterToDropArea,
      mouseLeaveFromDropArea,
      mouseEnterToResultDiv,
      mouseLeaveFromResultDiv,

      mouseDownAll,
      mouseUpAll,

      mouseUpDropArea,

      mouseDownResultDiv,
      mouseUpResultDiv,
      mouseDownNewFolder,
    }
  }
});
rootApp.mount('#root');
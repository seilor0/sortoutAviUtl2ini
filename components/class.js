
/**
 * パッケージ、フォルダの共通部分のクラス
 */
class Model {
  /**
   * @param {Object} args - 各種パラメータ
   * @param {string} args.name - パッケージ/フォルダ名
   */
  constructor({
    name='',
  }={}) {
    this.name=name;
  }
  // method
  clone() {
    return new Model({name:this.name});
  }
}
/**
 * パッケージデータのクラス
 * @extends Model
 */
export class PackageModel extends Model {
  /**
   * @param {Object} args - 各種パラメータ
   * @param {string} args.name - パッケージ名
   * @param {?number} args.order - **
   * @param {?number} args.initOrder - 読込時の並び順 **
   * @param {string[]} args.label - ** **
   * @param {number} args.hide - **
   * @param {boolean} args.toDelete - 書き出し時に削除するか否か
   * @param {boolean} args.uninstalled - 削除済みのパッケージか否か
   * @param {Object} args.exProps - aviutl2.iniの「label/hide/order以外の」**読込時の**各種設定項目 **
   */
  constructor({
    name='',
    order=null,
    initOrder=null, 
    label=[],
    hide=0,
    toDelete=false, 
    uninstalled=false, 
    exProps={},
  }={}) {
    super({name:name});
    this.order       = order;
    this.initOrder   = initOrder;
    this.label       = label;
    this.hide        = hide;
    this.toDelete    = toDelete;
    this.uninstalled = uninstalled;
    this.exProps       = structuredClone(exProps);
  }
  // method
  clone() {
    return new PackageModel({
      name        : this.name,
      order       : this.order,
      initOrder   : this.initOrder,
      label       : this.label,
      hide        : this.hide,
      toDelete    : this.toDelete,
      uninstalled : this.uninstalled,
      exProps     : structuredClone(this.exProps),
    });
  }
}
/**
 * フォントパッケージデータのクラス
 */
export class FontPackageModel extends PackageModel {
  /**
   * @param {Object} args - 各種パラメータ
   * @param {string} args.name - パッケージ名
   * @param {?number} args.order - **
   * @param {?number} args.initOrder - 読込時の並び順 **
   * @param {string[]} args.label - ** **
   * @param {number} args.hide - **
   * @param {boolean} args.toDelete - 書き出し時に削除するか否か
   * @param {boolean} args.uninstalled - 削除済みのパッケージか否か
   * @param {Object} args.exProps - aviutl2.iniの「label/hide/order以外の」**読込時の**各種設定項目 **
   * @param {Object} args.fontStyle - 
   * @param {?string} args.fontStyle.fontFamily - 
   * @param {?string} args.fontStyle.fontWeight - 
   * @param {?string} args.fontStyle.fontStretch - 
   */
  constructor({
    name='',
    order=null,
    initOrder=null, 
    label=[],
    hide=0,
    toDelete=false, 
    uninstalled=false, 
    exProps={},
    fontStyle={fontFamily: null, fontWeight: null, fontStretch: null},
  }={}) {
    super({
      name        : name,
      order       : order,
      initOrder   : initOrder,
      label       : label,
      hide        : hide,
      toDelete    : toDelete,
      uninstalled : uninstalled,
      exProps     : structuredClone(exProps),
    });
    this.fontStyle   = structuredClone(fontStyle);
  }
  // method
  clone() {
    return new FontPackageModel({
      name        : this.name,
      order       : this.order,
      initOrder   : this.initOrder,
      label       : this.label,
      hide        : this.hide,
      toDelete    : this.toDelete,
      uninstalled : this.uninstalled,
      fontStyle   : structuredClone(this.fontStyle),
    });
  }
}
/**
 * フォルダデータのクラス
 * @extends Model
 */
export class FolderModel extends Model {
  /**
   * @param {Object} args - 各種パラメータ
   * @param {string} args.name - フォルダ名
   * @param {boolean} args.isOpen - フォルダの開閉状態
   * @param {?number} args.order
   * @param {(PackageModel|FolderModel)[]} args.children - 格納されているデータの配列
   */
  constructor({
    name='',
    isOpen=true,
    order=null,
    children=[],
  }={}) {
    super({name:name});
    this.isOpen = isOpen;
    this.order = order;
    this.children = [...children];
  }
  // method
  clone() {
    return new FolderModel({
      name     : this.name,
      isOpen   : this.isOpen,
      order    : this.order,
      children : this.children.map(model=>model.clone()),
    });
  }
  has(model) {
    const result = this.children.some(child => {
      // folder
      if (child.children) {
        return child.has(model)

      // package
      } else {
        return child===model;
      }
    });
    return result;
  }
}
